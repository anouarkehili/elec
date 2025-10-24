import React from 'react';
import DashboardHome from '../dashboard/DashboardHome';

const ReportsPage: React.FC = () => {
  // إعادة استخدام صفحة الإحصائيات القديمة هنا
  return (
    <div className="p-4 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6 text-blue-900 arabic-text">التقارير والإحصائيات</h1>
      <DashboardHome />
    </div>
  );
};

export default ReportsPage;
