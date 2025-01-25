"""The Popcorn Picker data types."""

from dataclasses import dataclass
from pydantic import BaseModel

from homeassistant.config_entries import ConfigEntry


class Movie(BaseModel):
    """Data structure for a movie."""

    uuid: str
    title: str
    originaltitle: str
    classification: str
    genre: str
    releasedate: str


class MovieRating(BaseModel):
    """Data structure for a movie rating."""

    criticsrating: str
    criticsscore: int
    audiencerating: str
    audiencescore: int
    url: str


@dataclass
class PPConfig:
    """Popcorn Picker Config."""

    param1: str


type PPConfigEntry = ConfigEntry[PPConfig]
