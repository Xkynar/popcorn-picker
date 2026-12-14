"""Diagnostics support for Popcorn Picker."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.core import HomeAssistant

from .models import PPConfigEntry


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: PPConfigEntry
) -> dict[str, Any]:
    """Return diagnostics for a config entry.

    Everything here comes from public catalogs, so nothing needs redacting.
    """
    coordinator = entry.runtime_data
    movies = coordinator.data or {}
    return {
        "last_update_success": coordinator.last_update_success,
        "last_exception": repr(coordinator.last_exception)
        if coordinator.last_exception
        else None,
        "movie_count": len(movies),
        "unrated_movies": sorted(
            data.movie.originaltitle for data in movies.values() if data.rating is None
        ),
        "movies": [asdict(data) for data in movies.values()],
    }
