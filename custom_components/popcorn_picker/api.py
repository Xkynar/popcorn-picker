"""API clients to access movie data."""

from datetime import datetime
import logging
import re
from typing import Any
import unicodedata
import uuid

import aiohttp

from .models import Movie, MovieRating

_LOGGER = logging.getLogger(__name__)

NOS_DATE_FORMAT = "%Y-%m-%dT%H:%M"


class _NOSCinemasClient:
    """Client to interact with NOS Cinemas API."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        """Initialize the NOS Cinemas client."""
        self.session = session
        self.base_url = "https://www.cinemas.nos.pt/graphql/execute.json/cinemas"

    async def get_movie_catalog(self) -> list[Movie]:
        """Fetch the movies currently in theaters."""
        async with self.session.get(f"{self.base_url}/getAllMovies") as response:
            response.raise_for_status()
            payload = await response.json()

        items = payload["data"]["movieList"]["items"]

        # The catalog lists the same movie several times (e.g. per format)
        unique = {
            (item.get("originaltitle"), item.get("releasedate")): item
            for item in items
            if item.get("intheaters")
        }

        movies = []
        for item in unique.values():
            try:
                movies.append(_parse_movie(item))
            except (KeyError, TypeError, ValueError) as err:
                _LOGGER.debug("Skipping unparsable movie %s: %r", item, err)
        return movies


def _parse_date(value: str | None) -> datetime | None:
    """Parse a NOS date, if present."""
    return datetime.strptime(value, NOS_DATE_FORMAT) if value else None


def _nested(item: dict[str, Any], key: str, field: str) -> Any:
    """Return item[key][field] when item[key] is a dict."""
    value = item.get(key)
    return value.get(field) if isinstance(value, dict) else None


def _parse_movie(item: dict[str, Any]) -> Movie:
    """Convert a NOS catalog item into a Movie."""
    return Movie(
        uuid=item["uuid"],
        originaltitle=item["originaltitle"],
        releasedate=datetime.strptime(item["releasedate"], NOS_DATE_FORMAT),
        title=item.get("title"),
        classification=item.get("classification"),
        genre=item.get("genre"),
        format=item.get("format"),
        synopsis=_nested(item, "synopsis", "plaintext"),
        director=item.get("director"),
        cast=item.get("cast"),
        highlightstartdate=_parse_date(item.get("highlightstartdate")),
        highlightenddate=_parse_date(item.get("highlightenddate")),
        portraitimage=_nested(item, "portraitimages", "path"),
        landscapeimage=_nested(item, "landscapeimages", "path"),
        trailer=item.get("trailer"),
        duration=item.get("duration"),
    )


class MovieAPI:
    """Client to orchestrate the APIs."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        """Initialize the orchestration client."""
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
                _LOGGER.debug("No Rotten Tomatoes match for %s (%s)", name, year)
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
        """Find the hit that best matches the given name and year.

        Exact (normalized) title matches win over partial ones, and the release
        year wins over the previous year: festival premieres are often listed a
        year before their theatrical release in Portugal.
        """
        wanted = _normalize(name)
        if not wanted:
            return None

        def exact(title: str) -> bool:
            return title == wanted

        def partial(title: str) -> bool:
            # Whole words only, so "Up" doesn't match "Upgrade"
            return f" {title} " in f" {wanted} "

        for matches in (exact, partial):
            for candidate_year in (year, year - 1):
                for movie in hits:
                    title = _normalize(movie.get("title") or "")
                    if (
                        title
                        and movie.get("releaseYear") == candidate_year
                        and matches(title)
                    ):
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


def _normalize(title: str) -> str:
    """Lowercase, strip accents and punctuation for title comparison."""
    decomposed = unicodedata.normalize("NFKD", title)
    ascii_only = "".join(c for c in decomposed if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^\w]+", " ", ascii_only.casefold()).split())
