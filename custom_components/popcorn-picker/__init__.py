"""The Popcorn Picker integration."""

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .types import PPConfig, PPConfigEntry

PLATFORMS = [Platform.SENSOR]


async def async_setup_entry(hass: HomeAssistant, entry: PPConfigEntry) -> bool:
    """Set up the integration from UI."""
    # Extract UI config
    param1: str = entry.data["param1"]

    # Initialize data
    hass.data.setdefault(DOMAIN, {})
    entry.runtime_data = PPConfig(param1=param1)

    # Forward entry to sensor platform
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry):
    """Unload a config entry."""
    if unload_ok := await hass.config_entries.async_unload_platforms(entry, PLATFORMS):
        hass.data[DOMAIN].pop(entry.entry_id)

    return unload_ok
