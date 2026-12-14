"""The Popcorn Picker data types."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

    from .coordinator import MovieCoordinator


@dataclass(frozen=True, kw_only=True)
class Movie:
    """A movie from the cinema catalog."""

    uuid: str
    originaltitle: str
    releasedate: datetime
    title: str | None = None
    classification: str | None = None
    genre: str | None = None
    format: str | None = None
    synopsis: str | None = None
    director: str | None = None
    cast: str | None = None
    highlightstartdate: datetime | None = None
    highlightenddate: datetime | None = None
    portraitimage: str | None = None
    landscapeimage: str | None = None
    trailer: str | None = None
    duration: str | None = None


@dataclass(frozen=True, kw_only=True)
class MovieRating:
    """Rotten Tomatoes scores for a movie."""

    criticsrating: str | None = None
    criticsscore: int | None = None
    audiencerating: str | None = None
    audiencescore: int | None = None
    url: str | None = None


@dataclass(frozen=True, kw_only=True)
class MovieData:
    """A movie together with its rating."""

    movie: Movie
    rating: MovieRating | None = None


type PPConfigEntry = ConfigEntry[MovieCoordinator]
