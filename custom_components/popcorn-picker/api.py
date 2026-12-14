"""API clients to access movie data."""

from datetime import datetime
import logging
from typing import Any
import uuid

import aiohttp

from .types import Movie, MovieRating

_LOGGER = logging.getLogger(__name__)


class _NOSCinemasClient:
    """Client to interact with NOS Cinemas API."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        """Initialize the NOS Cinemas client."""
        self.session = session
        self.base_url = "https://www.cinemas.nos.pt/graphql/execute.json/cinemas"

    async def get_movie_catalog(self) -> list[Movie]:
        """Fetch the movie catalog asynchronously."""
        url = f"{self.base_url}/getAllMovies"
        async with self.session.get(url) as response:
            response.raise_for_status()  # Raise for HTTP errors
            allMovies_data = await response.json()
            allMovies_data = allMovies_data["data"]["movieList"]["items"]

            # Filter (in-theater and unique)
            catalog_data = filter(lambda m: m["intheaters"], allMovies_data)
            unique_catalog_data = {
                (movie["originaltitle"], movie["releasedate"]): movie
                for movie in catalog_data
            }.values()
            catalog_data = list(unique_catalog_data)

            return [
                Movie(
                    uuid=movie["uuid"],
                    originaltitle=movie["originaltitle"],
                    releasedate=datetime.strptime(
                        movie["releasedate"], "%Y-%m-%dT%H:%M"
                    ),
                    title=movie.get("title", None),
                    classification=movie.get("classification", None),
                    genre=movie.get("genre", None),
                    format=movie.get("format", None),
                    synopsis=movie.get("synopsis", {}).get("plaintext")
                    if movie.get("synopsis")
                    else None,
                    director=movie.get("director", None),
                    cast=movie.get("cast", None),
                    highlightstartdate=datetime.strptime(
                        movie["highlightstartdate"], "%Y-%m-%dT%H:%M"
                    )
                    if movie.get("highlightstartdate")
                    else None,
                    highlightenddate=datetime.strptime(
                        movie["highlightenddate"], "%Y-%m-%dT%H:%M"
                    )
                    if movie.get("highlightenddate")
                    else None,
                    portraitimage=movie.get("portraitimages", {}).get("path")
                    if movie.get("portraitimages")
                    else None,
                    landscapeimage=movie.get("landscapeimages", {}).get("path")
                    if movie.get("landscapeimages")
                    else None,
                    trailer=movie.get("trailer", None),
                    duration=movie.get("duration", None),
                )
                for movie in catalog_data
            ]


class MovieAPI:
    """Client to orchestrate the APIs."""

    def __init__(
        self, session: aiohttp.ClientSession, param1: str | None = None
    ) -> None:
        """Initialize the orchestration client."""
        self.param1 = param1
        self.cinema_client = _NOSCinemasClient(session)
        self.rt_client = _RottenTomatoesClient(session)

    async def fetch_movies(self) -> list[Movie]:
        """Fetch the latest catalog."""
        return await self.cinema_client.get_movie_catalog()

    async def fetch_movie_details(self, title: str, year: int) -> MovieRating | None:
        """Fetch details from a movie."""
        return await self.rt_client.get_movie_ratings(title, year)


class _RottenTomatoesClient:
    """Client to interact with the Rotten Tomatoes API."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        """Initialize the Rotten Tomatoes client."""
        self.session = session
        self.base_url = "https://79frdp12pn-dsn.algolia.net/1/indexes/*"
        self.headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "x-algolia-usertoken": str(uuid.uuid4()),
            "x-algolia-agent": "Algolia for JavaScript (4.14.3); Browser (lite)",
            "x-algolia-api-key": "175588f6e5f8319b27702e4cc4013561",
            "x-algolia-application-id": "79FRDP12PN",
        }

    async def get_movie_ratings(self, name: str, year: int) -> MovieRating | None:
        """Fetch movie ratings from Rotten Tomatoes by name and year asynchronously."""
        try:
            data = await self._query_api(name)
            hits = self._extract_hits(data)
            movie = self._find_matching_movie(hits, name, year)
            if not movie:
                # Some movies have its premiere in the year before in Film Festival
                # but have its theatrical release later depending on the region.
                # It's worth it to try searching the previous year.
                movie = self._find_matching_movie(hits, name, year - 1)

            if not movie:
                _LOGGER.warning("No movie found for %s (%s)", name, year)
                return None

            return self._format_movie_ratings(movie)
        except aiohttp.ClientError as e:
            _LOGGER.error("HTTP error while fetching ratings for %s: %s", name, e)
            return None
        except Exception:
            _LOGGER.exception("Unexpected error while fetching ratings for %s", name)
            return None

    async def _query_api(self, name: str) -> dict[str, Any]:
        """Send an asynchronous request to the Rotten Tomatoes API."""
        async with (
            self.session.post(
                f"{self.base_url}/queries",
                json={
                    "requests": [
                        {
                            "indexName": "content_rt",
                            "query": name,
                            "params": "filters=isEmsSearchable=1&hitsPerPage=20",
                        }
                    ]
                },
                headers=self.headers,
            ) as response,
        ):
            response.raise_for_status()
            return await response.json()

    @staticmethod
    def _extract_hits(data: dict[str, Any]) -> list[dict[str, Any]]:
        """Extract movie hits from API response."""
        return next(
            (
                result.get("hits", [])
                for result in data.get("results", [])
                if result.get("index") == "content_rt"
            ),
            [],
        )

    @staticmethod
    def _find_matching_movie(
        hits: list[dict[str, Any]], name: str, year: int
    ) -> dict[str, Any] | None:
        """Find a movie in the hits list that matches the given name and year."""
        for movie in hits:
            title = movie.get("title") or ""
            if not title:
                continue
            if movie.get("releaseYear") == year and (title == name or title in name):
                return movie
        return None

    @staticmethod
    def _format_movie_ratings(movie: dict[str, Any]) -> MovieRating:
        """Format movie ratings into a structured dictionary."""
        rotten_tomatoes = movie.get("rottenTomatoes", {})
        return MovieRating(
            url=f"https://www.rottentomatoes.com/m/{movie.get('vanity')}",
            audiencerating=_RottenTomatoesClient._get_audience_rating(
                rotten_tomatoes.get("audienceScore")
            ),
            audiencescore=rotten_tomatoes.get("audienceScore"),
            criticsrating=_RottenTomatoesClient._get_critics_rating(
                rotten_tomatoes.get("criticsScore"),
                rotten_tomatoes.get("certifiedFresh", False),
            ),
            criticsscore=rotten_tomatoes.get("criticsScore"),
        )

    @staticmethod
    def _get_critics_rating(score: int | None, certified_fresh: bool) -> str | None:
        """Get the critics rating based on score and certification."""
        if score is None:
            return None
        if certified_fresh:
            return "Certified Fresh"
        return "Fresh" if score >= 60 else "Rotten"

    @staticmethod
    def _get_audience_rating(score: int | None) -> str | None:
        """Get the audience rating based on the score."""
        if score is None:
            return None
        return "Upright" if score >= 60 else "Spilled"
