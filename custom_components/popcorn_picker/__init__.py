"""The Popcorn Picker integration."""

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .coordinator import MovieCoordinator
from .models import PPConfigEntry

PLATFORMS = [Platform.SENSOR]


async def async_setup_entry(hass: HomeAssistant, entry: PPConfigEntry) -> bool:
    """Set up Popcorn Picker from a config entry."""
    coordinator = MovieCoordinator(hass, entry)
    # Raises ConfigEntryNotReady (and HA retries later) if the catalog is unreachable
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PPConfigEntry) -> bool:
    """Unload a config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
