"""Popcorn Picker sensor platform."""

import datetime
import logging
from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, RATING_UPDATE_INTERVAL
from .coordinator import MovieSensorCoordinator
from .types import Movie, MovieRating, PPConfigEntry

_LOGGER = logging.getLogger(__name__)

SCAN_INTERVAL = datetime.timedelta(seconds=RATING_UPDATE_INTERVAL)

UNKNOWN = "?"


async def async_setup_entry(
    hass: HomeAssistant, entry: PPConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    """Set up sensors from UI."""
    entry_data = hass.data[DOMAIN][entry.entry_id]
    coordinator: MovieSensorCoordinator = entry_data["coordinator"]

    existing_sensors: dict[str, MovieSensorEntity] = {}
    entry_data["existing_sensors"] = existing_sensors

    async def update_entities() -> None:
        """Add, refresh and remove sensors based on the latest catalog."""
        if not coordinator.last_update_success:
            # Keep the current entities when the catalog could not be fetched
            return

        movies = {movie.uuid: movie for movie in coordinator.data or []}

        # Add new sensors and refresh the catalog data of existing ones
        new_entities = []
        for movie_id, movie in movies.items():
            if (sensor := existing_sensors.get(movie_id)) is not None:
                sensor.update_movie(movie)
                continue
            sensor = MovieSensorEntity(coordinator, movie)
            existing_sensors[movie_id] = sensor
            new_entities.append(sensor)
        if new_entities:
            async_add_entities(new_entities, True)

        # Remove sensors for movies no longer in theaters
        entity_registry = er.async_get(hass)
        for movie_id in set(existing_sensors) - set(movies):
            sensor = existing_sensors.pop(movie_id)
            if sensor.entity_id and entity_registry.async_get(sensor.entity_id):
                # Removing the registry entry also removes the entity
                entity_registry.async_remove(sensor.entity_id)
            else:
                await sensor.async_remove(force_remove=True)

    @callback
    def _schedule_update_entities() -> None:
        entry.async_create_background_task(
            hass, update_entities(), f"{DOMAIN} update entities"
        )

    entry.async_on_unload(coordinator.async_add_listener(_schedule_update_entities))

    await update_entities()


class MovieSensorEntity(SensorEntity):
    """Representation of a movie sensor."""

    _attr_icon = "mdi:movie-open"

    def __init__(self, coordinator: MovieSensorCoordinator, movie: Movie) -> None:
        """Initialize the sensor."""
        self.coordinator = coordinator
        self._movie = movie
        self._rating = MovieRating()
        self._attr_name = movie.originaltitle
        self._attr_unique_id = movie.uuid
        self._attr_device_info = coordinator.device_info

    @callback
    def update_movie(self, movie: Movie) -> None:
        """Refresh the catalog data (dates, images, ...) of this movie."""
        self._movie = movie
        if self.hass is not None and self.entity_id:
            self.async_write_ha_state()

    async def async_update(self) -> None:
        """Fetch the ratings for the movie."""
        try:
            rating = await self.coordinator.api.fetch_movie_details(
                self._movie.originaltitle, self._movie.releasedate.year
            )
            if rating is not None:
                self._rating = rating
        except Exception:
            _LOGGER.exception("Error updating sensor for %s", self._movie.originaltitle)

    @property
    def native_value(self) -> int | None:
        """Return the critics score."""
        return self._rating.criticsscore

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return extra state attributes."""
        title = self._movie.originaltitle or self._movie.title
        releasedate = self._movie.highlightstartdate or self._movie.releasedate
        enddate = self._movie.highlightenddate
        return {
            "title": title,
            "releasedate": releasedate.strftime("%d-%m-%Y") if releasedate else UNKNOWN,
            "enddate": enddate.strftime("%d-%m-%Y") if enddate else UNKNOWN,
            "classification": self._movie.classification or UNKNOWN,
            "genre": self._movie.genre or UNKNOWN,
            "format": self._movie.format or UNKNOWN,
            "synopsis": self._movie.synopsis or UNKNOWN,
            "director": self._movie.director or UNKNOWN,
            "cast": self._movie.cast or UNKNOWN,
            "portraitimage": self._movie.portraitimage or UNKNOWN,
            "landscapeimage": self._movie.landscapeimage or UNKNOWN,
            "trailer": self._movie.trailer or UNKNOWN,
            "duration": self._movie.duration or UNKNOWN,
            "criticsrating": _or_unknown(self._rating.criticsrating),
            "criticsscore": _or_unknown(self._rating.criticsscore),
            "audiencerating": _or_unknown(self._rating.audiencerating),
            "audiencescore": _or_unknown(self._rating.audiencescore),
        }


def _or_unknown(value: Any) -> Any:
    """Return the value, or the placeholder when missing (0 is a valid score)."""
    return UNKNOWN if value is None else value
