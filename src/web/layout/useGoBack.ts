import { useLocation, useNavigate } from 'react-router';

/** Returns to the previous screen, or to `fallback` when the app was opened right here. */
export function useGoBack(fallback = '/'): () => void {
  const navigate = useNavigate();
  const isFirstScreen = useLocation().key === 'default';
  return () => void (isFirstScreen ? navigate(fallback) : navigate(-1));
}
