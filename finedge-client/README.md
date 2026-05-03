# FinEdge Client

Production-ready React project scaffold for a banking application with:

- Functional components and hooks
- JavaScript-only source files
- JWT authentication support
- Role-based routing for `Admin`, `Employee`, and `Customer`
- API integration helpers for an ASP.NET Core Web API

## Scripts

- `npm start` runs the development server
- `npm test` runs the test suite
- `npm run build` creates the production bundle

## Environment

Create a `.env` file when you wire the frontend to your backend:

```bash
REACT_APP_API_BASE_URL=https://localhost:5001/api
REACT_APP_API_TIMEOUT_MS=15000
```

## Folder Structure

```text
src
|-- api
|   |-- apiClient.js
|   `-- endpoints.js
|-- components
|   |-- auth
|   |   `-- LoginForm.js
|   |-- common
|   |   |-- AppLoader.js
|   |   |-- PageHeader.js
|   |   `-- StatCard.js
|   `-- navigation
|       `-- AppNavigation.js
|-- config
|   `-- env.js
|-- constants
|   |-- roles.js
|   |-- routes.js
|   `-- storageKeys.js
|-- contexts
|   `-- AuthContext.js
|-- hooks
|   `-- useAuth.js
|-- layouts
|   |-- AuthLayout.js
|   `-- DashboardLayout.js
|-- pages
|   |-- admin
|   |   `-- AdminDashboardPage.js
|   |-- auth
|   |   `-- LoginPage.js
|   |-- customer
|   |   `-- CustomerDashboardPage.js
|   |-- employee
|   |   `-- EmployeeDashboardPage.js
|   `-- shared
|       |-- LandingPage.js
|       |-- NotFoundPage.js
|       `-- UnauthorizedPage.js
|-- routes
|   |-- AppRouter.js
|   |-- ProtectedRoute.js
|   `-- routeConfig.js
|-- services
|   |-- authService.js
|   |-- dashboardService.js
|   `-- tokenService.js
|-- styles
|   `-- globals.css
|-- utils
|   |-- jwt.js
|   `-- routeHelpers.js
|-- App.js
|-- index.js
`-- reportWebVitals.js
```

## Architecture Notes

- `api/` centralizes HTTP logic, request timeouts, auth headers, and endpoint definitions.
- `services/` contains business-facing operations so pages and components stay focused on UI.
- `contexts/` manages authenticated session state and exposes role helpers across the app.
- `routes/` owns protected route logic and role-based navigation rules.
- `pages/` is organized by feature area and role so each workspace can grow independently.
- `utils/jwt.js` reads JWT claims in a way that works well with common ASP.NET Core claim formats.

## Backend Integration

- Point your ASP.NET Core authentication endpoint to `POST /auth/login`.
- Return a JWT that includes role claims such as `role`, `roles`, or the standard ASP.NET Core role claim URI.
- Add backend endpoints under `api/endpoints.js`, then expose them through `services/`.
- Keep authorization rules aligned in both the frontend route guards and backend policies.
