"""Tests for setting up and unloading the integration."""

import aiohttp
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.popcorn_picker.coordinator import MovieCoordinator


async def test_setup_unload_and_reload(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> None:
    """The entry can be set up, unloaded and reloaded."""
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.LOADED
    assert isinstance(config_entry.runtime_data, MovieCoordinator)
    assert len(hass.states.async_entity_ids("sensor")) == 2

    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.NOT_LOADED

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.LOADED
    assert len(hass.states.async_entity_ids("sensor")) == 2


async def test_setup_retries_when_catalog_unavailable(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> None:
    """Setup is retried later when the catalog can't be fetched."""
    fetch_movies, _ = mock_api
    fetch_movies.side_effect = aiohttp.ClientError("down")

    await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.SETUP_RETRY
