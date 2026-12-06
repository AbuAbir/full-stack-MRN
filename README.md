# Naming Contests

Browse naming briefs, propose names, and vote for your favorite. This demo uses React and TypeScript on the frontend, an Express API, and MongoDB to persist contests, submissions, and votes.

## Run locally

Install Node.js 24 and Docker with Compose. Use `nvm use` if you manage Node through nvm.

```sh
npm ci
docker compose up -d --wait
npm run seed
npm run dev:server
```

Open a second terminal in the repo and run `npm run dev`. Open [localhost:5173](http://localhost:5173) in your browser. Vite proxies API requests to Express on port 8081. Both dev processes watch for changes.

To run the production build locally, stop the dev processes, run `npm run build` and then `npm start`, and open [localhost:8081](http://localhost:8081). Express serves both the UI and API in that mode. Set `MONGODB_URI` and `DATABASE_NAME` to use another database. Set `HOST` and `PORT` to configure the server bind address for a deployed build. Seed the target database before opening the demo.

## Try the demo

1. Open **Cognitive Building Bricks** to see the brief and its existing suggestions.
2. Enter a new name and select **Submit name**. The suggestion appears on the page.
3. Vote for a suggestion and refresh the page. The total and your vote persist.

The seed command inserts missing fixtures and preserves existing submissions and votes. Voting is scoped to a browser-generated demo visitor ID, so clearing browser storage or using a different browser creates a separate visitor. This demo uses no account sign-in.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Integration tests use a uniquely named MongoDB collection namespace and cover list and detail responses, validation, concurrent duplicate submissions, concurrent votes, and repeated seeding. GitHub Actions starts MongoDB and runs the same checks.

## Credits and enhancements

The original scaffold and sample naming briefs came from Samer Buna’s [Learning Full-Stack JavaScript Development: MongoDB, Node, and React](https://github.com/LinkedInLearning/learning-full-stack-javascript-development-mongodb-node-and-react-2424660). This modernization adds a full contest browsing flow, submissions and voting backed by MongoDB, repeatable seeding, Vite builds, and automated verification.
