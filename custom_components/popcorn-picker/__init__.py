"""The Popcorn Picker integration."""

from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .const import CONF_PARAM1, DOMAIN
from .coordinator import MovieSensorCoordinator
from .types import PPConfig, PPConfigEntry

PLATFORMS = [Platform.SENSOR]


async def async_setup_entry(hass: HomeAssistant, entry: PPConfigEntry) -> bool:
    """Set up the integration from UI."""
    entry.runtime_data = PPConfig(param1=entry.data[CONF_PARAM1])

    coordinator = MovieSensorCoordinator(hass, entry)
    # Raises ConfigEntryNotReady (and HA retries later) if the catalog is unreachable
    await coordinator.async_config_entry_first_refresh()

    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = {"coordinator": coordinator}

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PPConfigEntry) -> bool:
    """Unload a config entry."""
    if unload_ok := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data.get(DOMAIN, {}).pop(entry.entry_id, None)

    return unload_ok
