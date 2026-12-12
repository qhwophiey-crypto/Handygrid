import { isRouteErrorResponse, useRouteError } from 'react-router'
import ErrorScreen from './errors/ErrorScreen'

/**
 * The router's error boundary: maps any thrown error onto the designed
 * 401/403/404/500 screens (PR #3). A no-match route arrives here as a 404
 * response; anything else unexpected maps to 500.
 */
export default function ErrorPage() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : 500

  return <ErrorScreen status={status === 401 || status === 403 || status === 404 ? status : 500} />
}
