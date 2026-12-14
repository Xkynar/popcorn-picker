"""Tests for diagnostics."""

import aiohttp
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.popcorn_picker.diagnostics import (
    async_get_config_entry_diagnostics,
)

from .conftest import make_movie


async def test_diagnostics(
    hass: HomeAssistant, config_entry: MockConfigEntry, mock_api
) -> None:
    """Diagnostics list the movies, their ratings and the last error."""
    fetch_movies, _ = mock_api
    fetch_movies.return_value.append(make_movie("u", "Unrated"))
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    result = await async_get_config_entry_diagnostics(hass, config_entry)

    assert result["last_update_success"] is True
    assert result["last_exception"] is None
    assert result["movie_count"] == 3
    assert result["unrated_movies"] == ["Unrated"]
    movie_a = next(m for m in result["movies"] if m["movie"]["uuid"] == "a")
    assert movie_a["movie"]["originaltitle"] == "Movie A"
    assert movie_a["rating"]["criticsscore"] == 91

    fetch_movies.side_effect = aiohttp.ClientError("down")
    await config_entry.runtime_data.async_refresh()

    result = await async_get_config_entry_diagnostics(hass, config_entry)
    assert result["last_update_success"] is False
    assert "down" in result["last_exception"]
    assert result["movie_count"] == 3
