import { Redirect } from "expo-router";
import { homeFor, useAuth } from "../context/AuthContext";

// "/" sends each session to its home.
export default function Index() {
  const { user } = useAuth();
  return <Redirect href={user ? homeFor(user) : "/login"} />;
}
