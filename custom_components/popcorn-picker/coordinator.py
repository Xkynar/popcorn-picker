"""The Movie Sensor Coordinator."""

import datetime
import logging

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .api import MovieAPI
from .const import CATALOG_UPDATE_INTERVAL, DOMAIN
from .types import Movie, PPConfigEntry, PPConfig

_LOGGER = logging.getLogger(__name__)


class MovieSensorCoordinator(DataUpdateCoordinator[list[Movie]]):
    """Coordinator to manage movie data updates."""

    def __init__(self, hass: HomeAssistant, entry: PPConfigEntry) -> None:
        """Initialize the coordinator."""
        self.entry = entry
        self.cfg: PPConfig = entry.runtime_data
        self.api = MovieAPI(self.cfg.param1)
        self.device_id = None
        self.device_info = None
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            update_interval=datetime.timedelta(seconds=CATALOG_UPDATE_INTERVAL),
        )

    async def _async_setup(self) -> None:
        # Create a device registry entry for "NOS Cinemas"
        device_registry = dr.async_get(self.hass)
        self.device_info = {
            "identifiers": {(DOMAIN, "nos_cinemas")},
            "name": "NOS Cinemas",
            "manufacturer": "NOS",
            "model": "Cinema",
        }
        device = device_registry.async_get_or_create(
            config_entry_id=self.entry.entry_id, **self.device_info
        )
        self.device_id = device.id

    async def _async_update_data(self) -> list[Movie]:
        """Fetch the latest movie list."""
        try:
            return await self.api.fetch_movies()
        except Exception as e:
            _LOGGER.error("Error fetching movies", extra={"error": e})
            return []
