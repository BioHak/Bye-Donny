# Chrome Web Store Permission Justification

## storage

Bye, Donny! uses the Chrome `storage` permission only to save the user's extension preferences locally.

Stored settings include:

- whether the filter is active
- whether all supported news sites are enabled
- individual enabled/disabled state for supported news outlets

No browsing content or personal information is stored.

## Host permissions

Bye, Donny! requests access only to explicitly supported news websites.

The extension requires host access in order to:

1. read visible headline and story-card text
2. identify story cards containing references to Donald Trump
3. temporarily hide those story-card DOM elements
4. restore hidden content when the user disables the filter

All page analysis occurs locally in the browser.

No webpage content is transmitted externally.

## Remote code

Bye, Donny! does not execute remote JavaScript or dynamically downloaded code.

All executable code is included within the extension package.
