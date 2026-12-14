"""Coordinator fetching the movie catalog and ratings."""

from __future__ import annotations

import asyncio
import logging
from typing import TYPE_CHECKING

from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import MovieAPI
from .const import DOMAIN, RATING_CONCURRENCY, UPDATE_INTERVAL
from .models import Movie, MovieData, MovieRating

if TYPE_CHECKING:
    from .models import PPConfigEntry

_LOGGER = logging.getLogger(__name__)


class MovieCoordinator(DataUpdateCoordinator[dict[str, MovieData]]):
    """Fetch the in-theater catalog and the rating of each movie."""

    config_entry: PPConfigEntry

    def __init__(self, hass: HomeAssistant, entry: PPConfigEntry) -> None:
        """Initialize the coordinator."""
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=UPDATE_INTERVAL,
        )
        self.api = MovieAPI(async_get_clientsession(hass))

    async def _async_update_data(self) -> dict[str, MovieData]:
        """Fetch the latest catalog, then the ratings."""
        try:
            movies = await self.api.fetch_movies()
        except Exception as err:
            # Raising keeps the last known data (and the existing entities)
            raise UpdateFailed(f"Error fetching movies: {err}") from err

        previous = self.data or {}
        semaphore = asyncio.Semaphore(RATING_CONCURRENCY)

        async def fetch_rating(movie: Movie) -> MovieRating | None:
            async with semaphore:
                rating = await self.api.fetch_movie_details(
                    movie.originaltitle, movie.releasedate.year
                )
            if rating is None and movie.uuid in previous:
                # Keep the last known rating if Rotten Tomatoes is unavailable
                return previous[movie.uuid].rating
            return rating

        ratings = await asyncio.gather(*(fetch_rating(m) for m in movies))
        return {
            movie.uuid: MovieData(movie=movie, rating=rating)
            for movie, rating in zip(movies, ratings, strict=True)
        }
