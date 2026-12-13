import { useLocalSearchParams } from "expo-router";
import RegisterScreen from "../../../pages/auth/RegisterScreen";

// Deep link: cdcconnect://join/<token> (or the web join URL) opens registration with the invite.
export default function JoinRoute() {
  const { token } = useLocalSearchParams();
  return <RegisterScreen token={Array.isArray(token) ? token[0] : token} />;
}
