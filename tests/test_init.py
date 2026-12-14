"""Tests for setting up and unloading the integration."""

from unittest.mock import AsyncMock, patch

import aiohttp
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from .conftest import DOMAIN, make_movie, pp


@pytest.fixture
def config_entry(hass: HomeAssistant) -> MockConfigEntry:
    """Add a config entry."""
    entry = MockConfigEntry(domain=DOMAIN, data={pp.const.CONF_PARAM1: "x"})
    entry.add_to_hass(hass)
    return entry


@pytest.fixture
def mock_api():
    """Mock the remote APIs."""
    with (
        patch.object(
            pp.api.MovieAPI,
            "fetch_movies",
            AsyncMock(return_value=[make_movie("a", "Movie A")]),
        ) as fetch_movies,
        patch.object(
            pp.api.MovieAPI,
            "fetch_movie_details",
            AsyncMock(return_value=pp.types.MovieRating(criticsscore=80)),
        ),
    ):
        yield fetch_movies


async def test_setup_unload_and_reload(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> None:
    """The entry can be set up, unloaded and reloaded."""
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.LOADED
    assert len(hass.states.async_entity_ids("sensor")) == 1

    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.NOT_LOADED
    assert config_entry.entry_id not in hass.data[DOMAIN]

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.LOADED
    assert len(hass.states.async_entity_ids("sensor")) == 1


async def test_setup_retries_when_catalog_unavailable(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> None:
    """Setup is retried later when the catalog can't be fetched."""
    mock_api.side_effect = aiohttp.ClientError("down")

    await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.SETUP_RETRY
