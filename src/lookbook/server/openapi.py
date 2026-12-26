"""Print the OpenAPI schema. `npm run types` generates the page's TypeScript types from it."""

import json

from lookbook.server.app import create_api

if __name__ == "__main__":
    print(json.dumps(create_api().openapi(), indent=2, sort_keys=True))
