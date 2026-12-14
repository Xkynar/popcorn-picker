"""Tests for the movie sensors."""

from datetime import datetime
from unittest.mock import AsyncMock, patch

import aiohttp
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from .conftest import DOMAIN, make_movie, pp

RATINGS = {
    "Movie A": pp.types.MovieRating(
        criticsscore=91, criticsrating="Certified Fresh", audiencescore=85
    ),
    "Zero Movie": pp.types.MovieRating(
        criticsscore=0, criticsrating="Rotten", audiencescore=0
    ),
}


@pytest.fixture
def fetch_movies():
    """Mock the catalog and ratings APIs; return the catalog mock."""

    async def fetch_movie_details(title, year):
        return RATINGS.get(title)

    with (
        patch.object(
            pp.api.MovieAPI,
            "fetch_movies",
            AsyncMock(
                return_value=[
                    make_movie("a", "Movie A", genre="Drama"),
                    make_movie("z", "Zero Movie"),
                ]
            ),
        ) as fetch,
        patch.object(
            pp.api.MovieAPI,
            "fetch_movie_details",
            AsyncMock(side_effect=fetch_movie_details),
        ),
    ):
        yield fetch


@pytest.fixture
async def setup_entry(hass: HomeAssistant, fetch_movies) -> MockConfigEntry:
    """Set up the integration."""
    entry = MockConfigEntry(domain=DOMAIN, data={pp.const.CONF_PARAM1: "x"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _coordinator(hass: HomeAssistant, entry: MockConfigEntry):
    return hass.data[DOMAIN][entry.entry_id]["coordinator"]


def _sensor_entity_ids(hass: HomeAssistant, entry: MockConfigEntry) -> set[str]:
    return {
        e.entity_id
        for e in er.async_entries_for_config_entry(er.async_get(hass), entry.entry_id)
    }


async def test_sensors_created(hass: HomeAssistant, setup_entry) -> None:
    """One sensor per movie, with the critics score as state."""
    state = hass.states.get("sensor.movie_a")
    assert state.state == "91"
    assert state.attributes["title"] == "Movie A"
    assert state.attributes["genre"] == "Drama"
    assert state.attributes["criticsrating"] == "Certified Fresh"
    assert state.attributes["audiencescore"] == 85
    assert state.attributes["audiencerating"] == "?"
    assert state.attributes["releasedate"] == "01-01-2026"
    assert state.attributes["synopsis"] == "?"

    entry = er.async_get(hass).async_get("sensor.movie_a")
    assert entry.unique_id == "a"
    assert entry.device_id is not None


async def test_zero_score_is_not_unknown(hass: HomeAssistant, setup_entry) -> None:
    """A score of 0 is shown as 0, not as unknown."""
    state = hass.states.get("sensor.zero_movie")
    assert state.state == "0"
    assert state.attributes["criticsscore"] == 0
    assert state.attributes["audiencescore"] == 0


async def test_failed_refresh_keeps_sensors(
    hass: HomeAssistant, setup_entry, fetch_movies
) -> None:
    """A transient catalog failure doesn't remove any sensors."""
    before = _sensor_entity_ids(hass, setup_entry)
    fetch_movies.side_effect = aiohttp.ClientError("down")

    await _coordinator(hass, setup_entry).async_refresh()
    await hass.async_block_till_done()

    assert _sensor_entity_ids(hass, setup_entry) == before
    assert hass.states.get("sensor.movie_a").state == "91"


async def test_catalog_changes_add_and_remove_sensors(
    hass: HomeAssistant, setup_entry, fetch_movies
) -> None:
    """Movies leaving theaters are removed, new ones are added."""
    fetch_movies.return_value = [
        make_movie("a", "Movie A"),
        make_movie("n", "New Movie"),
    ]

    await _coordinator(hass, setup_entry).async_refresh()
    await hass.async_block_till_done()

    assert _sensor_entity_ids(hass, setup_entry) == {
        "sensor.movie_a",
        "sensor.new_movie",
    }
    assert hass.states.get("sensor.zero_movie") is None
    assert hass.states.get("sensor.new_movie").state == "unknown"


async def test_catalog_changes_update_existing_sensors(
    hass: HomeAssistant, setup_entry, fetch_movies
) -> None:
    """Catalog data such as the end date is refreshed on existing sensors."""
    fetch_movies.return_value = [
        make_movie("a", "Movie A", highlightenddate=datetime(2026, 2, 1)),
        make_movie("z", "Zero Movie"),
    ]

    await _coordinator(hass, setup_entry).async_refresh()
    await hass.async_block_till_done()

    state = hass.states.get("sensor.movie_a")
    assert state.attributes["enddate"] == "01-02-2026"
    assert state.state == "91"


async def test_renaming_entity_id(
    hass: HomeAssistant, setup_entry, caplog: pytest.LogCaptureFixture
) -> None:
    """Changing a sensor's entity ID works and doesn't duplicate it."""
    er.async_get(hass).async_update_entity(
        "sensor.movie_a", new_entity_id="sensor.my_movie"
    )
    await hass.async_block_till_done()

    assert hass.states.get("sensor.my_movie").state == "91"
    assert hass.states.get("sensor.movie_a") is None
    assert "Error" not in caplog.text

    await _coordinator(hass, setup_entry).async_refresh()
    await hass.async_block_till_done()
    assert _sensor_entity_ids(hass, setup_entry) == {
        "sensor.my_movie",
        "sensor.zero_movie",
    }
