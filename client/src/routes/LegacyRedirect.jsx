import { Navigate, useLocation, useParams } from "react-router";
export default function LegacyRedirect({ to, parameter, query }) {
  const values = useParams();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  if (parameter && values[parameter]) params.set(query, values[parameter]);
  return (
    <Navigate
      replace
      to={{ pathname: to, search: params.toString(), hash: location.hash }}
    />
  );
}
