"""Popcorn Picker sensor platform."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import MovieCoordinator
from .models import MovieData, MovieRating, PPConfigEntry

UNKNOWN = "?"
DATE_FORMAT = "%d-%m-%Y"


async def async_setup_entry(
    hass: HomeAssistant,
    entry: PPConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up one sensor per movie currently in theaters."""
    coordinator = entry.runtime_data
    known: set[str] = set()

    @callback
    def _sync_entities() -> None:
        """Add sensors for new movies and remove those no longer in theaters."""
        if not coordinator.last_update_success:
            return
        current = set(coordinator.data)

        if new := current - known:
            known.update(new)
            async_add_entities(MovieSensor(coordinator, uuid) for uuid in new)

        if gone := known - current:
            known.difference_update(gone)
            entity_registry = er.async_get(hass)
            for uuid in gone:
                if entity_id := entity_registry.async_get_entity_id(
                    "sensor", DOMAIN, uuid
                ):
                    entity_registry.async_remove(entity_id)

    _sync_entities()
    entry.async_on_unload(coordinator.async_add_listener(_sync_entities))


class MovieSensor(CoordinatorEntity[MovieCoordinator], SensorEntity):
    """A movie in theaters; its state is the Rotten Tomatoes critics score."""

    _attr_has_entity_name = True
    _attr_icon = "mdi:movie-open"
    _attr_device_info = DeviceInfo(
        identifiers={(DOMAIN, "nos_cinemas")},
        name="NOS Cinemas",
        manufacturer="NOS",
        model="Cinema",
        entry_type=DeviceEntryType.SERVICE,
    )

    def __init__(self, coordinator: MovieCoordinator, uuid: str) -> None:
        """Initialize the sensor."""
        super().__init__(coordinator)
        self._uuid = uuid
        self._attr_unique_id = uuid
        self._attr_name = self._data.movie.originaltitle

    @property
    def _data(self) -> MovieData:
        return self.coordinator.data[self._uuid]

    @property
    def available(self) -> bool:
        """Return if the movie is still in the catalog."""
        return super().available and self._uuid in self.coordinator.data

    @property
    def native_value(self) -> int | None:
        """Return the critics score."""
        return self._rating.criticsscore

    @property
    def _rating(self) -> MovieRating:
        return self._data.rating or MovieRating()

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return the movie details and ratings."""
        movie = self._data.movie
        rating = self._rating
        releasedate = movie.highlightstartdate or movie.releasedate
        enddate = movie.highlightenddate
        return {
            "title": movie.originaltitle or movie.title,
            "releasedate": releasedate.strftime(DATE_FORMAT),
            "enddate": enddate.strftime(DATE_FORMAT) if enddate else UNKNOWN,
            "classification": movie.classification or UNKNOWN,
            "genre": movie.genre or UNKNOWN,
            "format": movie.format or UNKNOWN,
            "synopsis": movie.synopsis or UNKNOWN,
            "director": movie.director or UNKNOWN,
            "cast": movie.cast or UNKNOWN,
            "portraitimage": movie.portraitimage or UNKNOWN,
            "landscapeimage": movie.landscapeimage or UNKNOWN,
            "trailer": movie.trailer or UNKNOWN,
            "duration": movie.duration or UNKNOWN,
            "criticsrating": _or_unknown(rating.criticsrating),
            "criticsscore": _or_unknown(rating.criticsscore),
            "audiencerating": _or_unknown(rating.audiencerating),
            "audiencescore": _or_unknown(rating.audiencescore),
            "url": _or_unknown(rating.url),
        }


def _or_unknown(value: Any) -> Any:
    """Return the value, or the placeholder when missing (0 is a valid score)."""
    return UNKNOWN if value is None else value
