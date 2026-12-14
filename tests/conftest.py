"""Fixtures for testing."""

from datetime import datetime
import importlib
import json
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

# The integration folder contains a hyphen, so it can't be imported with a
# plain ``import`` statement.
PACKAGE = "custom_components.popcorn-picker"

pp = SimpleNamespace(
    init=importlib.import_module(PACKAGE),
    api=importlib.import_module(f"{PACKAGE}.api"),
    const=importlib.import_module(f"{PACKAGE}.const"),
    types=importlib.import_module(f"{PACKAGE}.types"),
)

DOMAIN = pp.const.DOMAIN
FIXTURES = Path(__file__).parent / "fixtures"
NOS_URL = "https://www.cinemas.nos.pt/graphql/execute.json/cinemas/getAllMovies"
RT_URL = "https://79frdp12pn-dsn.algolia.net/1/indexes/*/queries"


def load_fixture(name: str) -> Any:
    """Load a JSON fixture."""
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


def make_movie(uuid: str, title: str, year: int = 2026, **kwargs: Any):
    """Build a Movie with sensible defaults."""
    fields = dict.fromkeys(
        (
            "title",
            "classification",
            "genre",
            "format",
            "synopsis",
            "director",
            "cast",
            "highlightstartdate",
            "highlightenddate",
            "portraitimage",
            "landscapeimage",
            "trailer",
            "duration",
        )
    )
    fields.update(kwargs)
    return pp.types.Movie(
        uuid=uuid, originaltitle=title, releasedate=datetime(year, 1, 1), **fields
    )


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """Enable custom integrations."""
    return


@pytest.fixture
def nos_payload() -> dict[str, Any]:
    """Return a NOS Cinemas catalog response."""
    return load_fixture("nos_movies.json")


@pytest.fixture
def rt_payload() -> dict[str, Any]:
    """Return a Rotten Tomatoes search response."""
    return load_fixture("rt_search.json")
