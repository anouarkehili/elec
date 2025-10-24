import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  CreditCard,
  Users,
  UserPlus,
  FileText,
  Settings,
  Tag,
  UserCheck
} from 'lucide-react';

const Sidebar: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();

  const menuItems = [
    {
      path: '/dashboard',
      icon: LayoutDashboard,
      label: 'الصفحة الرئيسية',
      exact: true,
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/categories',
      icon: Tag,
      label: 'الفئات',
      allowedRoles: ['admin']
    },
    {
      path: '/dashboard/products',
      icon: Package,
      label: 'المنتجات',
      allowedRoles: ['admin']
    },
    {
      path: '/dashboard/purchases',
      icon: ShoppingCart,
      label: 'المشتريات',
      allowedRoles: ['admin']
    },
    {
      path: '/dashboard/invoices',
      icon: CreditCard,
      label: 'الفواتير',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/sales',
      icon: CreditCard,
      label: 'المبيعات',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/subscriptions',
      icon: FileText,
      label: 'الاشتراكات',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/subscribers',
      icon: Users,
      label: 'المشتركين',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/internal-sales',
      icon: UserPlus,
      label: 'القائمة البيضاء',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/customers',
      icon: UserCheck,
      label: 'الزبائن',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/users',
      icon: Users,
      label: 'المستخدمين',
      allowedRoles: ['admin']
    },
    {
      path: '/dashboard/reports',
      icon: FileText,
      label: 'التقارير',
      allowedRoles: ['admin', 'employee']
    },
    {
      path: '/dashboard/settings',
      icon: Settings,
      label: 'الإعدادات',
      allowedRoles: ['admin']
    }
  ];

  // فلترة العناصر حسب صلاحيات المستخدم
  const filteredMenuItems = menuItems.filter(item => 
    item.allowedRoles.includes(user?.role || 'employee')
  );
  return (
  <aside style={{ paddingTop: 72 }} className="h-full w-64 sidebar-dark shadow-lg border-l border-gray-800 flex flex-col">
      <div className="h-3" />
      {/* قائمة التنقل */}
      <div className="mx-2 p-2 rounded-lg flex-1">
        <nav className="space-y-1">
          {filteredMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? location.pathname === item.path
              : location.pathname.startsWith(item.path);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3 py-2 text-base rounded-lg transition-all duration-200 nav-item-ar ${isActive ? 'active' : ''} arabic-text`}
                style={{ justifyContent: 'flex-start' }}
              >
                <Icon className="nav-icon-ar flex-shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
      {/* مساحة فارغة في الأسفل */}
      <div className="flex-0 h-8" />
    </aside>
  );
};

export default Sidebar;
