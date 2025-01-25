"""Popcorn Picker sensor platform."""

import datetime
import logging

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN, RATING_UPDATE_INTERVAL
from .coordinator import MovieSensorCoordinator
from .types import Movie, MovieRating, PPConfigEntry

_LOGGER = logging.getLogger(__name__)

SCAN_INTERVAL = datetime.timedelta(seconds=RATING_UPDATE_INTERVAL)


async def async_setup_entry(
    hass: HomeAssistant, entry: PPConfigEntry, async_add_entities
):
    """Set up sensors from UI."""
    # Create the coordinator
    coordinator = MovieSensorCoordinator(hass, entry)
    hass.data[DOMAIN]["coordinator"] = coordinator

    # Perform the first update
    await coordinator.async_config_entry_first_refresh()

    # Track the existing sensors
    existing_sensors: dict[int, MovieSensorEntity] = {}
    hass.data[DOMAIN]["existing_sensors"] = existing_sensors

    # Handle dynamic entity updates
    async def update_entities():
        """Update sensors dynamically based on new data."""
        new_movie_ids: set[int] = {movie.uuid for movie in coordinator.data or []}
        current_movie_ids: set[int] = set(existing_sensors.keys())

        # Add new sensors
        to_add = new_movie_ids - current_movie_ids
        new_entities = []
        for movie_id in to_add:
            movie = next(movie for movie in coordinator.data if movie.uuid == movie_id)
            sensor = MovieSensorEntity(coordinator, movie)
            existing_sensors[movie_id] = sensor
            new_entities.append(sensor)
        if new_entities:
            async_add_entities(new_entities, True)

        # Remove obsolete sensors
        to_remove = current_movie_ids - new_movie_ids
        for movie_id in to_remove:
            sensor = existing_sensors.pop(movie_id)

            # Remove the entity from Home Assistant
            entity_registry = er.async_get(hass)
            entity_registry.async_remove(sensor.entity_id)

            # Optionally call the entity's async_remove method
            await sensor.async_remove()

    # Run the update_entities function after every coordinator update
    coordinator.async_add_listener(lambda: hass.async_create_task(update_entities()))

    # Initial entity update
    await update_entities()


class MovieSensorEntity(SensorEntity):
    """Representation of a movie sensor."""

    def __init__(self, coordinator: MovieSensorCoordinator, movie: Movie) -> None:
        """Initialize the sensor."""
        self.coordinator = coordinator
        self._movie = movie
        self._rating = MovieRating()
        self._attr_name = movie.originaltitle
        self._attr_unique_id = movie.uuid
        self._attr_icon = "mdi:movie-open"
        self._attr_device_id = coordinator.device_id
        self._attr_device_info = coordinator.device_info

    async def async_update(self):
        """Fetch additional data for the movie."""
        try:
            rating = await self.coordinator.api.fetch_movie_details(
                self._movie.originaltitle, self._movie.releasedate.year
            )
            if rating is not None:
                self._rating = rating
        except Exception as e:
            _LOGGER.error(f"Error updating sensor for {self._movie.originaltitle}: {e}")

    async def async_remove(self):
        """Remove the entity when it's no longer needed."""
        existing_sensors = self.hass.data[DOMAIN]["existing_sensors"]
        existing_sensors.pop(self._movie.uuid, None)
        await super().async_remove()

    @property
    def state(self):
        """Return the state of the sensor."""
        return self._rating.criticsscore

    @property
    def extra_state_attributes(self):
        """Return extra state attributes."""
        title = self._movie.originaltitle or self._movie.title
        releasedate = self._movie.highlightstartdate or self._movie.releasedate
        enddate = self._movie.highlightenddate
        return {
            "title": title,
            "releasedate": releasedate.strftime("%d-%m-%Y") if releasedate else "?",
            "enddate": enddate.strftime("%d-%m-%Y") if enddate else "?",
            "classification": self._movie.classification or "?",
            "genre": self._movie.genre or "?",
            "format": self._movie.format or "?",
            "synopsis": self._movie.synopsis or "?",
            "director": self._movie.director or "?",
            "cast": self._movie.cast or "?",
            "portraitimage": self._movie.portraitimage or "?",
            "landscapeimage": self._movie.landscapeimage or "?",
            "trailer": self._movie.trailer or "?",
            "duration": self._movie.duration or "?",
            "criticsrating": self._rating.criticsrating or "?",
            "criticsscore": self._rating.criticsscore or "?",
            "audiencerating": self._rating.audiencerating or "?",
            "audiencescore": self._rating.audiencescore or "?",
        }
