"""The Popcorn Picker data types."""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel

from homeassistant.config_entries import ConfigEntry


class Movie(BaseModel):
    """Data structure for a movie."""

    uuid: str
    originaltitle: str
    releasedate: datetime
    title: str | None
    classification: str | None
    genre: str | None
    format: str | None
    synopsis: str | None
    director: str | None
    cast: str | None
    highlightstartdate: datetime | None
    highlightenddate: datetime | None
    portraitimage: str | None
    landscapeimage: str | None
    trailer: str | None
    duration: str | None


class MovieRating(BaseModel):
    """Data structure for a movie rating."""

    criticsrating: str | None = None
    criticsscore: int | None = None
    audiencerating: str | None = None
    audiencescore: int | None = None
    url: str | None = None


class PPConfig(BaseModel):
    """Popcorn Picker Config."""

    param1: str


type PPConfigEntry = ConfigEntry[PPConfig]
