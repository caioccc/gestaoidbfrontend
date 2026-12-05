import { useEffect, useState } from 'react';
import DefaultLanding from '../components/landing/DefaultLanding';
import InstitutionalLanding from '../components/landing/InstitutionalLanding';
import GoogleTagManager from '../components/GoogleTagManager';
import { isIdbcenDeployment } from '../utils/landingConfig';

export default function HomePage() {
  const [isIdbcen, setIsIdbcen] = useState(() => isIdbcenDeployment());

  useEffect(() => {
    setIsIdbcen(isIdbcenDeployment());
  }, []);

  return (
    <>
      <GoogleTagManager />
      {isIdbcen ? <InstitutionalLanding /> : <DefaultLanding />}
    </>
  );
}
