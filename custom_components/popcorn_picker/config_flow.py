"""Config flow for the Popcorn Picker integration."""

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, NAME


class PopcornPickerConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Popcorn Picker."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Confirm the setup; there is nothing to configure."""
        if user_input is None:
            return self.async_show_form(step_id="user")

        return self.async_create_entry(title=NAME, data={})
