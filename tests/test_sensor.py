"""Tests for the movie sensors."""

from datetime import datetime

import aiohttp
from homeassistant.const import STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from .conftest import make_movie

MOVIE_A = "sensor.nos_cinemas_movie_a"
ZERO_MOVIE = "sensor.nos_cinemas_zero_movie"


@pytest.fixture
async def setup_entry(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> MockConfigEntry:
    """Set up the integration."""
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return config_entry


async def _refresh(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    await entry.runtime_data.async_refresh()
    await hass.async_block_till_done()


def _entity_ids(hass: HomeAssistant, entry: MockConfigEntry) -> set[str]:
    return {
        e.entity_id
        for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)
    }


async def test_sensors_created(hass: HomeAssistant, setup_entry) -> None:
    """One sensor per movie, with the critics score as state."""
    state = hass.states.get(MOVIE_A)
    assert state.state == "91"
    assert state.name == "NOS Cinemas Movie A"
    assert state.attributes["title"] == "Movie A"
    assert state.attributes["genre"] == "Drama"
    assert state.attributes["criticsrating"] == "Certified Fresh"
    assert state.attributes["audiencescore"] == 85
    assert state.attributes["audiencerating"] == "?"
    assert state.attributes["releasedate"] == "01-01-2026"
    assert state.attributes["enddate"] == "?"
    assert state.attributes["synopsis"] == "?"
    assert state.attributes["url"] == "https://www.rottentomatoes.com/m/movie_a"

    entity = er.async_get(hass).async_get(MOVIE_A)
    assert entity.unique_id == "a"
    device = dr.async_get(hass).async_get(entity.device_id)
    assert device.name == "NOS Cinemas"
    assert device.entry_type is dr.DeviceEntryType.SERVICE


async def test_zero_score_is_not_unknown(hass: HomeAssistant, setup_entry) -> None:
    """A score of 0 is shown as 0, not as unknown."""
    state = hass.states.get(ZERO_MOVIE)
    assert state.state == "0"
    assert state.attributes["criticsscore"] == 0
    assert state.attributes["audiencescore"] == 0


async def test_failed_catalog_refresh_keeps_sensors(
    hass: HomeAssistant, setup_entry, mock_api
) -> None:
    """A catalog failure makes sensors unavailable without removing them."""
    fetch_movies, _ = mock_api
    before = _entity_ids(hass, setup_entry)
    fetch_movies.side_effect = aiohttp.ClientError("down")

    await _refresh(hass, setup_entry)
    assert _entity_ids(hass, setup_entry) == before
    assert hass.states.get(MOVIE_A).state == "unavailable"

    fetch_movies.side_effect = None
    await _refresh(hass, setup_entry)
    assert hass.states.get(MOVIE_A).state == "91"


async def test_failed_rating_keeps_last_rating(
    hass: HomeAssistant, setup_entry, mock_api
) -> None:
    """A Rotten Tomatoes failure keeps the last known rating."""
    _, fetch_details = mock_api
    fetch_details.side_effect = None
    fetch_details.return_value = None

    await _refresh(hass, setup_entry)

    assert hass.states.get(MOVIE_A).state == "91"


async def test_ratings_fetched_once_per_movie(
    hass: HomeAssistant, setup_entry, mock_api
) -> None:
    """Each update fetches each movie's rating once."""
    _, fetch_details = mock_api
    assert sorted(c.args for c in fetch_details.call_args_list) == [
        ("Movie A", 2026),
        ("Zero Movie", 2026),
    ]


async def test_catalog_changes_add_and_remove_sensors(
    hass: HomeAssistant, setup_entry, mock_api
) -> None:
    """Movies leaving theaters are removed, new ones are added."""
    fetch_movies, _ = mock_api
    fetch_movies.return_value = [
        make_movie("a", "Movie A"),
        make_movie("n", "New Movie"),
    ]

    await _refresh(hass, setup_entry)

    assert _entity_ids(hass, setup_entry) == {MOVIE_A, "sensor.nos_cinemas_new_movie"}
    assert hass.states.get(ZERO_MOVIE) is None
    assert hass.states.get("sensor.nos_cinemas_new_movie").state == STATE_UNKNOWN

    # A movie coming back to theaters gets its sensor back
    fetch_movies.return_value = [make_movie("z", "Zero Movie")]
    await _refresh(hass, setup_entry)
    assert _entity_ids(hass, setup_entry) == {ZERO_MOVIE}
    assert hass.states.get(ZERO_MOVIE).state == "0"


async def test_catalog_changes_update_existing_sensors(
    hass: HomeAssistant, setup_entry, mock_api
) -> None:
    """Catalog data such as the end date is refreshed on existing sensors."""
    fetch_movies, _ = mock_api
    fetch_movies.return_value = [
        make_movie("a", "Movie A", highlightenddate=datetime(2026, 2, 1)),
        make_movie("z", "Zero Movie"),
    ]

    await _refresh(hass, setup_entry)

    state = hass.states.get(MOVIE_A)
    assert state.attributes["enddate"] == "01-02-2026"
    assert state.state == "91"


async def test_renaming_entity_id(
    hass: HomeAssistant, setup_entry, caplog: pytest.LogCaptureFixture
) -> None:
    """Changing a sensor's entity ID works and doesn't duplicate it."""
    er.async_get(hass).async_update_entity(MOVIE_A, new_entity_id="sensor.my_movie")
    await hass.async_block_till_done()

    assert hass.states.get("sensor.my_movie").state == "91"
    assert hass.states.get(MOVIE_A) is None

    await _refresh(hass, setup_entry)
    assert _entity_ids(hass, setup_entry) == {"sensor.my_movie", ZERO_MOVIE}
    assert "Error" not in caplog.text
