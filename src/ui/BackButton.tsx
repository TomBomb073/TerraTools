import { Link } from "react-router-dom";
import { IconArrowLeft } from "./icons";

export function BackButton({ to = "/" }: { to?: string }) {
  return (
    <Link className="btn btn-secondary back-btn" to={to}>
      <IconArrowLeft />
      Back
    </Link>
  );
}
