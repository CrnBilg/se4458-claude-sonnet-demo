# Todo API

## Run

Run these from the `app/` folder:

```sh
npm install
npm start    # http://localhost:3000
npm test
```

Todos are stored in `data/todos.json`. Set `DATA_FILE` to use another file.

## Routes

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| GET | `/todos` | List todos | 200 |
| POST | `/todos` | Create a todo | 201 |
| GET | `/todos/:id` | Get a todo | 200 |
| PUT | `/todos/:id` | Update a todo (only the fields sent) | 200 |
| DELETE | `/todos/:id` | Delete a todo | 204 |
| GET | `/api-docs` | Swagger UI | 200 |

Invalid input returns 400 and an unknown id returns 404, both as `{ "error": "..." }`.

## Query parameters for `GET /todos`

| Name | Values | Default |
| --- | --- | --- |
| `completed` | `true`, `false` | no filter |
| `priority` | `low`, `normal`, `high` | no filter |
| `page` | integer, 1 or more | `1` |
| `limit` | integer from 1 to 50 | `10` |

Filters can be combined and are applied before pagination. The response body is an array, and the `X-Total-Count` header holds the number of matching todos across all pages. A page past the end returns an empty array.

Example: `/todos?priority=high&completed=false&page=2&limit=5`

## Todo fields

| Field | Notes |
| --- | --- |
| `id` | assigned by the server |
| `title` | non-empty string, required on create |
| `completed` | boolean, default `false` |
| `priority` | `low`, `normal`, `high`, default `normal` |
| `createdAt` | assigned by the server |

Stored todos without `priority` are returned and filtered as `normal`. Such a record gets the field only if an update sends it.
