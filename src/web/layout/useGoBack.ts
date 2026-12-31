import { useLocation, useNavigate } from 'react-router';

/** Returns to the previous screen, or to Home when the app was opened right here. */
export function useGoBack(): () => void {
  const navigate = useNavigate();
  const isFirstScreen = useLocation().key === 'default';
  return () => void (isFirstScreen ? navigate('/') : navigate(-1));
}
