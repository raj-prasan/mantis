# Mantis CLI

Mantis CLI is a terminal interface for a Mantis server.

## Requirements

- Bun 1.3.14 or newer

## Install

```sh
npm install --global @mantiscode/cli
```

## Sign in

Run the CLI:

```sh
mantis
```

In the CLI, run `/login`. Mantis opens a browser for sign-in and saves your login token in your home directory. Use `/logout` to sign out.

The CLI defaults to the hosted Mantis API and its Clerk OAuth configuration. To connect to a different deployment, set `API_URL` and, if needed, `CLERK_API_URL`, `CLERK_FRONTEND_API_URL`, and `CLERK_OAUTH_CLIENT_ID`.

This CLI is distributed under the MIT license.
