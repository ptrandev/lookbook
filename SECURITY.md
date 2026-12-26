# Security

Report a security problem privately through [GitHub security advisories](https://github.com/ptrandev/lookbook/security/advisories/new). Include the version of Lookbook you're running and the steps you took to see the problem. Use demo data in the report.

By default, the page listens on the computer where it's running. For [access from another device](docs/service.md#access-from-another-device), you can set a shared password or turn login off. A password protects the closet data and photos and slows repeated wrong guesses. Anyone who can reach the page with login off can see the closet, save or delete outfits, and change the avatar.

Anyone who can reach the page can read its health status at `/health`. Anyone with access to the closet folder can read the files directly.

The page uses plain HTTP. Someone who can read the network traffic can see the password and closet data, so keep the page off the public internet.
