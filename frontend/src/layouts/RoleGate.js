import { Redirect } from "expo-router";
import { homeFor, useAuth } from "../context/AuthContext";

// Second line of defence behind the root Stack.Protected guards: a group layout renders
// only for its own role, so no authed screen can mount for the wrong session.
export default function RoleGate({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  if (user.role !== role) return <Redirect href={homeFor(user)} />;
  return children;
}
