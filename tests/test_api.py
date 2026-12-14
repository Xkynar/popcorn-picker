"""Tests for the API clients."""

from datetime import datetime
from http import HTTPStatus

import aiohttp
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
import pytest

from custom_components.popcorn_picker.api import (
    MovieAPI,
    _normalize,
    _RottenTomatoesClient,
)
from custom_components.popcorn_picker.models import MovieRating

from .conftest import NOS_URL, RT_URL, load_fixture


@pytest.fixture
def movie_api(hass: HomeAssistant, aioclient_mock) -> MovieAPI:
    """Return a MovieAPI using the mocked HTTP session."""
    return MovieAPI(async_get_clientsession(hass))


async def test_catalog_filters_and_parses(movie_api, aioclient_mock, nos_payload):
    """Only valid in-theater movies are returned, de-duplicated and parsed."""
    aioclient_mock.get(NOS_URL, json=nos_payload)

    movies = {m.originaltitle: m for m in await movie_api.fetch_movies()}

    # "Old Movie" isn't in theaters, "No Flag" has no flag, "Broken Date" can't
    # be parsed and must not break the rest of the catalog.
    assert set(movies) == {"Dune: Part Three", "Zero Hero"}
    dune = movies["Dune: Part Three"]
    # Duplicates (same title and release date) are collapsed into one movie
    assert dune.uuid in {"dune-1", "dune-2"}
    assert dune.releasedate == datetime(2026, 12, 17)

    zero = movies["Zero Hero"]
    assert zero.synopsis is None
    assert zero.portraitimage is None
    assert zero.highlightstartdate is None


async def test_catalog_parses_optional_fields(movie_api, aioclient_mock, nos_payload):
    """Optional fields are mapped when present."""
    items = nos_payload["data"]["movieList"]["items"]
    nos_payload["data"]["movieList"]["items"] = [items[0]]
    aioclient_mock.get(NOS_URL, json=nos_payload)

    (dune,) = await movie_api.fetch_movies()

    assert dune.uuid == "dune-1"
    assert dune.title == "Duna: Parte Três"
    assert dune.synopsis == "Paul returns."
    assert dune.portraitimage == "/content/dam/dune-portrait.jpg"
    assert dune.landscapeimage == "/content/dam/dune-landscape.jpg"
    assert dune.highlightstartdate == datetime(2026, 12, 17)
    assert dune.highlightenddate == datetime(2027, 1, 14)
    assert dune.duration == "166"


async def test_catalog_http_error_raises(movie_api, aioclient_mock):
    """HTTP errors from the catalog are raised to the coordinator."""
    aioclient_mock.get(NOS_URL, status=HTTPStatus.INTERNAL_SERVER_ERROR)

    with pytest.raises(aiohttp.ClientResponseError):
        await movie_api.fetch_movies()


async def test_catalog_unexpected_payload_raises(movie_api, aioclient_mock):
    """A catalog without the expected structure is an error."""
    aioclient_mock.get(NOS_URL, json={"data": None})

    with pytest.raises(TypeError):
        await movie_api.fetch_movies()


async def test_rating_exact_match(movie_api, aioclient_mock, rt_payload):
    """A matching movie returns its scores and labels."""
    aioclient_mock.post(RT_URL, json=rt_payload)

    rating = await movie_api.fetch_movie_details("Dune: Part Three", 2026)

    assert rating == MovieRating(
        criticsrating="Certified Fresh",
        criticsscore=92,
        audiencerating="Upright",
        audiencescore=88,
        url="https://www.rottentomatoes.com/m/dune_part_three",
    )
    # The search request is sent with the movie name
    _, _, body, _ = aioclient_mock.mock_calls[0]
    assert body["requests"][0]["query"] == "Dune: Part Three"


async def test_rating_score_zero_and_missing(movie_api, aioclient_mock, rt_payload):
    """A score of 0 is kept; a missing score has no label."""
    aioclient_mock.post(RT_URL, json=rt_payload)

    rating = await movie_api.fetch_movie_details("Zero Hero", 2026)

    assert rating.criticsscore == 0
    assert rating.criticsrating == "Rotten"
    assert rating.audiencescore is None
    assert rating.audiencerating is None


async def test_rating_http_error_returns_none(movie_api, aioclient_mock):
    """HTTP errors while fetching ratings are logged, not raised."""
    aioclient_mock.post(RT_URL, status=HTTPStatus.TOO_MANY_REQUESTS)

    assert await movie_api.fetch_movie_details("Dune: Part Three", 2026) is None


async def test_rating_unexpected_payload_returns_none(movie_api, aioclient_mock):
    """A malformed payload doesn't break the update."""
    aioclient_mock.post(RT_URL, json={"results": "nope"})

    assert await movie_api.fetch_movie_details("Dune: Part Three", 2026) is None


def _hits() -> list[dict]:
    return load_fixture("rt_search.json")["results"][1]["hits"]


@pytest.mark.parametrize(
    ("name", "year", "vanity"),
    [
        # Exact match, ignoring case, accents and punctuation
        ("Dune: Part Three", 2026, "dune_part_three"),
        ("dune part three", 2026, "dune_part_three"),
        ("Amelie", 2026, "amelie"),
        # Festival premieres are listed the year before
        ("Festival Darling", 2026, "festival_darling"),
        # The exact title wins over a shorter, partial one
        ("Avatar: Fire and Ash", 2026, "avatar_fire_and_ash"),
        # A partial match on whole words is still accepted
        ("Avatar (Dobrado)", 2026, "avatar_partial"),
        # No match: wrong year, partial words, empty titles
        ("Dune: Part Three", 2024, None),
        ("Up", 2026, None),
        ("Unknown Film", 2026, None),
        ("", 2026, None),
    ],
)
def test_find_matching_movie(name, year, vanity):
    """Titles are matched strictly enough to avoid false positives."""
    movie = _RottenTomatoesClient._find_matching_movie(_hits(), name, year)
    assert (movie or {}).get("vanity") == vanity


def test_normalize():
    """Titles are normalized for comparison."""
    assert (
        _normalize("  Amélie: O Fabuloso   Destino!  ") == "amelie o fabuloso destino"
    )


@pytest.mark.parametrize(
    ("score", "certified", "expected"),
    [
        (None, False, None),
        (0, False, "Rotten"),
        (59, False, "Rotten"),
        (60, False, "Fresh"),
        (75, True, "Certified Fresh"),
    ],
)
def test_critics_rating(score, certified, expected):
    """Critics labels follow the Rotten Tomatoes thresholds."""
    assert _RottenTomatoesClient._get_critics_rating(score, certified) == expected


@pytest.mark.parametrize(
    ("score", "expected"), [(None, None), (0, "Spilled"), (60, "Upright")]
)
def test_audience_rating(score, expected):
    """Audience labels follow the Rotten Tomatoes thresholds."""
    assert _RottenTomatoesClient._get_audience_rating(score) == expected
