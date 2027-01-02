# Echo Blog API

Base URL:

```text
https://echoblog-api.onrender.com
```

All API routes return JSON unless the response is `204 No Content`. Post and
comment IDs in paths are integers.

## Health checks

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Confirms the API process is responding. |
| `GET` | `/ready` | Confirms the API can reach PostgreSQL; returns `503` if it cannot. |

Use `/ready` as the Render health check path when database readiness should be
checked too.

## Authentication

Admin-only endpoints require a JWT in the `Authorization` header:

```http
Authorization: Bearer <accessToken>
```

### `POST /v1/auth/login`

Accepts the admin credentials and returns a JWT that expires in 30 minutes.

Request:

```json
{
  "username": "admin",
  "password": "your-password"
}
```

Success (`200`):

```json
{
  "accessToken": "<jwt>",
  "tokenType": "Bearer",
  "expiresIn": 1800
}
```

Possible errors: `400` for missing or invalid fields, `401` for incorrect
credentials, and `429` when the login rate limit is exceeded.

### `POST /v1/auth/logout`

Requires a JWT. Increments the admin's token version, invalidating all
previously issued JWTs for that account.

Success: `204 No Content`.

## Posts

### Public published-post listing

`GET /v1/published?page=1&limit=10`

Returns published posts and pagination metadata. `page` defaults to `1`;
`limit` defaults to `10` and is capped at `100`.

Response shape:

```json
{
  "data": [],
  "pagination": {
    "currentPage": 1,
    "totalPages": 0,
    "totalItems": 0,
    "itemsPerPage": 10,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

**Current behavior:** this endpoint also publishes any scheduled posts whose
scheduled time has passed. Therefore, a scheduled post may not be published
until this endpoint receives a request.

### Admin post lists

All require a JWT and accept `page` and `limit` query parameters.

| Method | Path | Results |
| --- | --- | --- |
| `GET` | `/v1/scheduled` | Scheduled posts |
| `GET` | `/v1/drafts` | Draft posts |
| `GET` | `/v1/archive` | Archived posts |
| `GET` | `/v1/removed` | Removed posts |

These use the same paginated response format shown above.

### `POST /v1/user/posts`

Requires a JWT. Creates a post as a draft. `title` and `content` are required;
`excerpt` and `categories` are optional. Categories must be values from the
`PostCategory` enum.

Valid categories: `Opinion`, `Analysis`, `Technology`, `Culture`, `Society`,
`Reviews`, `Personal`, `Religion`, `Health`, `Travel`, `Fitness`, `Sports`,
`Books`, `Politics`, `Science`, `Education`, `Philosophy`, `Psychology`,
`Cooperate`, `Business`, `Entrepreneurship`, `Leadership`, `Marketing`,
`Finance`, `Investing`, `Careers`, `Productivity`, `Management`, and `AI`.

Request:

```json
{
  "title": "A sample post",
  "excerpt": "A short summary",
  "content": "The full post content.",
  "categories": ["Opinion", "Technology"]
}
```

Success: `201 Created`, with the created post's `id`, `slug`, `title`,
`excerpt`, `status`, and `createdAt`.

Limits: title up to 250 characters; excerpt up to 320 characters.

### `PUT /v1/user/posts/:id`

Requires a JWT. Updates the post's title, excerpt, content, and categories.
The title and content are required. If `categories` is omitted, the current
implementation sets the post's categories to an empty list. The post slug is
not changed when its title changes.

Success: `200 OK`, with the updated post. Returns `400` for validation errors,
`404` if no post exists, or `409` for a uniqueness conflict.

### Post status actions

All require a JWT and return the updated post as JSON.

| Method | Path | Effect |
| --- | --- | --- |
| `PATCH` | `/v1/user/posts/:id/publish` | Sets status to `Published`, sets `publishedAt` to now, and clears scheduled/removal times. |
| `PATCH` | `/v1/user/posts/:id/unpublish` | Sets status to `Removed`, clears publication/scheduled times, and sets `removedAt`. Despite the route name, this is a removal action. |
| `PATCH` | `/v1/user/posts/:id/archive` | Sets status to `Archived`. |
| `PATCH` | `/v1/user/posts/:id/unarchive` | Restores status based on the saved publication/schedule times; otherwise restores as `Draft`. |
| `PATCH` | `/v1/user/posts/:id/schedule` | Schedules publication for a future date. |

Schedule request:

```json
{
  "scheduledFor": "2027-02-01T18:00:00Z"
}
```

The date should be an ISO 8601 string with a timezone. Invalid IDs or dates
return `400`; missing posts return `404`.

### Deleting posts

There is a `deletePost` controller, but it is **not registered on a route**.
There is currently no HTTP delete endpoint.

## Comments and replies

Comments are guest-accessible. `username` is optional; omitting it creates an
anonymous comment. `content` is required. Username is limited to 15 characters.

### `POST /v1/posts/:id/comments`

Creates a top-level comment on a published post.

Request:

```json
{
  "username": "reader42",
  "content": "Thanks for sharing this."
}
```

For an anonymous comment, omit `username` or send an empty string. Success:
`201 Created`. Returns `404` if the post does not exist or is not published,
`400` for invalid input, or `429` when rate limited.

### `GET /v1/posts/:id/comments?page=1&limit=20`

Returns a paginated list of comments on a published post. The default limit is
20, capped at 100. Each comment includes `hasReplies`.

### `POST /v1/comments/:id/replies`

Creates a reply to the comment identified by `:id`. Uses the same request body
and validation as the top-level comment endpoint.

### `GET /v1/comments/:id/replies?page=1&limit=20`

Returns paginated direct replies to the selected comment. Each reply includes
`hasReplies`.

**Moderation note:** the current schema has no comment moderation status.
Submitted comments and replies are immediately returned by public comment
endpoints.

## Reactions

Valid reaction types: `Like`, `Love`, `Dislike`, and `Insightful`.

### `PUT /v1/posts/:id/reaction`

Sets or changes the current visitor's reaction to a published post.

Request:

```json
{
  "type": "Like"
}
```

The API identifies a visitor with an HTTP-only `reactionVisitor` cookie and
allows one reaction per visitor per post. The reaction can be changed by
calling the endpoint again. Returns `404` for a post that is not published,
`400` for invalid input, or `429` when rate limited.

### `GET /v1/posts/:id/reaction`

Returns totals for every reaction type, the total number of reactions, and the
current visitor's reaction if the cookie is present.

Example:

```json
{
  "counts": {
    "Like": 3,
    "Love": 0,
    "Dislike": 0,
    "Insightful": 1
  },
  "total": 4,
  "myReaction": "Like"
}
```

## Pagination

Paginated endpoints accept:

| Query parameter | Default | Maximum | Meaning |
| --- | --- | --- | --- |
| `page` | `1` | — | Page number, starting at 1 |
| `limit` | `10` for post lists; `20` for comments | `100` | Items per page |

Invalid or out-of-range values are clamped to the supported minimum/maximum.

## Common errors and rate limits

Validation errors use this shape:

```json
{
  "errors": [
    {
      "msg": "Post title cannot be empty",
      "path": "title"
    }
  ]
}
```

Not-found and other handled errors generally use:

```json
{
  "error": "Post not found"
}
```

Current per-IP limits:

| Endpoint group | Limit |
| --- | --- |
| Login | 5 requests per 15 minutes |
| Guest comments and replies | 5 requests per 10 minutes |
| Reactions | 30 requests per minute |

## Browser clients and CORS

Browser clients hosted on a different origin need that exact origin allowed by
the API's CORS configuration. **The current CORS callback in `index.js` needs
fixing before cross-origin browser use:** it calls `this.callback` instead of
the callback parameter. Also, `ADMIN_ORIGINS` is currently treated as one
origin string, not a comma-separated list. The CORS middleware does not enable
credentials; cookie-based reactions from a browser on another origin require
the client to send credentials and the API to allow credentials for the
specific client origin. Do not combine credentialed requests with a wildcard
origin.

## Data and deployment notes

- The API is hosted at `https://echoblog-api.onrender.com`.
- Admin JWTs are bearer tokens and expire after 30 minutes.
- The category/tag migration drops the old `Category`, `Tag`, and join tables.
  Do not deploy it to a database with data to preserve without first preparing
  a data-preserving migration or backup.
