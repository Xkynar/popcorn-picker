"""The Popcorn Picker constants."""

from datetime import timedelta

DOMAIN = "popcorn_picker"
NAME = "Popcorn Picker"

UPDATE_INTERVAL = timedelta(hours=24)

# Maximum number of concurrent Rotten Tomatoes requests
RATING_CONCURRENCY = 4
