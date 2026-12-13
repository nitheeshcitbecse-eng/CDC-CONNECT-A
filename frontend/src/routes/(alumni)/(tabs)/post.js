import { Redirect } from "expo-router";

// The Post tab pushes /referrals/new (see the tab listener); this covers a direct link to /post.
export default function PostTab() {
  return <Redirect href="/referrals/new" />;
}
