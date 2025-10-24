import React from 'react';
import POSPanel from './POSPanel';

const POSPage: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center h-full w-full bg-gradient-to-br from-blue-50 to-purple-50 p-4">
      <div className="w-full max-w-5xl">
        <POSPanel />
      </div>
    </div>
  );
};

export default POSPage;
