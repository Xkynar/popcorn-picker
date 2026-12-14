"""Fixtures for testing."""

from collections.abc import Generator
from datetime import datetime
import json
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.popcorn_picker.api import MovieAPI
from custom_components.popcorn_picker.const import DOMAIN, NAME
from custom_components.popcorn_picker.models import Movie, MovieRating

FIXTURES = Path(__file__).parent / "fixtures"
NOS_URL = "https://www.cinemas.nos.pt/graphql/execute.json/cinemas/getAllMovies"
RT_URL = "https://79frdp12pn-dsn.algolia.net/1/indexes/*/queries"


def load_fixture(name: str) -> Any:
    """Load a JSON fixture."""
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def make_movie(uuid: str, title: str, year: int = 2026, **kwargs: Any) -> Movie:
    """Build a Movie released on January 1st of the given year."""
    return Movie(
        uuid=uuid, originaltitle=title, releasedate=datetime(year, 1, 1), **kwargs
    )


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """Enable custom integrations."""
    return


@pytest.fixture
def nos_payload() -> dict[str, Any]:
    """Return a NOS Cinemas catalog response."""
    return load_fixture("nos_movies.json")


@pytest.fixture
def rt_payload() -> dict[str, Any]:
    """Return a Rotten Tomatoes search response."""
    return load_fixture("rt_search.json")


@pytest.fixture
def config_entry(hass) -> MockConfigEntry:
    """Add a config entry."""
    entry = MockConfigEntry(domain=DOMAIN, title=NAME, data={})
    entry.add_to_hass(hass)
    return entry


RATINGS = {
    "Movie A": MovieRating(
        criticsscore=91,
        criticsrating="Certified Fresh",
        audiencescore=85,
        url="https://www.rottentomatoes.com/m/movie_a",
    ),
    "Zero Movie": MovieRating(criticsscore=0, criticsrating="Rotten", audiencescore=0),
}


@pytest.fixture
def mock_api() -> Generator[tuple[AsyncMock, AsyncMock]]:
    """Mock the catalog and ratings APIs.

    Returns the (fetch_movies, fetch_movie_details) mocks.
    """

    async def fetch_movie_details(title: str, year: int) -> MovieRating | None:
        return RATINGS.get(title)

    with (
        patch.object(
            MovieAPI,
            "fetch_movies",
            AsyncMock(
                return_value=[
                    make_movie("a", "Movie A", genre="Drama"),
                    make_movie("z", "Zero Movie"),
                ]
            ),
        ) as fetch_movies,
        patch.object(
            MovieAPI,
            "fetch_movie_details",
            AsyncMock(side_effect=fetch_movie_details),
        ) as fetch_details,
    ):
        yield fetch_movies, fetch_details
