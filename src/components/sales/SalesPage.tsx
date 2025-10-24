import React, { useState, useEffect } from 'react';
import { Search, Calendar, Package } from 'lucide-react';
import { useGym } from '../../contexts/GymContext';

interface SaleItem {
  id: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  sale_date: string;
  sale_time: string;
  is_credit: boolean;
  paid_amount: number;
}

const SalesPage: React.FC = () => {
  const { gymId } = useGym();
  const [sales, setSales] = useState<SaleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');

  useEffect(() => {
    loadSales();
  }, [gymId]);

  const loadSales = async () => {
    try {
      const data = await window.electronAPI.query(`
        SELECT 
          ii.id,
          ii.product_id,
          p.name as product_name,
          ii.quantity,
          ii.unit_price,
          ii.total_price,
          i.invoice_number,
          i.customer_name,
          i.customer_phone,
          i.created_at as sale_date,
          i.is_credit,
          i.paid_amount
        FROM invoice_items ii
        JOIN invoices i ON ii.invoice_id = i.id
        JOIN products p ON ii.product_id = p.id
        WHERE i.gym_id = ?
        ORDER BY i.created_at DESC, p.name ASC
      `, [gymId]);

      const formattedData = data.map((item: any) => ({
        ...item,
        sale_time: new Date(item.sale_date).toLocaleTimeString('ar-DZ'),
        sale_date: new Date(item.sale_date).toLocaleDateString('ar-DZ')
      }));

      setSales(formattedData);
    } catch (error) {
      console.error('Error loading sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ar-DZ', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const filteredSales = sales.filter(sale => {
    const matchesSearch = sale.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         sale.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         sale.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         sale.customer_phone?.includes(searchTerm);
    
    const matchesDate = !dateFilter || sale.sale_date.includes(dateFilter);
    const matchesProduct = !productFilter || sale.product_name.toLowerCase().includes(productFilter.toLowerCase());
    
    return matchesSearch && matchesDate && matchesProduct;
  });

  const totalSales = filteredSales.reduce((sum, sale) => sum + sale.total_price, 0);
  const totalQuantity = filteredSales.reduce((sum, sale) => sum + sale.quantity, 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 arabic-text">
            المبيعات - المنتجات المباعة
          </h1>
          <p className="text-gray-600 arabic-text">
            قائمة بالمنتجات التي تم بيعها مع تفاصيل كل عملية بيع
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card-ar">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input-ar pr-10"
              placeholder="البحث باسم المنتج أو رقم الفاتورة..."
            />
          </div>
          
          <div className="relative">
            <Package className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="form-input-ar pr-10"
              placeholder="تصفية باسم المنتج..."
            />
          </div>
          
          <div className="relative">
            <Calendar className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="form-input-ar pr-10"
              placeholder="تصفية بالتاريخ..."
            />
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card-ar bg-gradient-to-r from-blue-500 to-blue-600 text-white">
          <div className="text-center">
            <Package className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-lg font-semibold arabic-text">إجمالي المنتجات المباعة</h3>
            <p className="text-2xl font-bold">{totalQuantity}</p>
          </div>
        </div>

        <div className="card-ar bg-gradient-to-r from-green-500 to-green-600 text-white">
          <div className="text-center">
            <Package className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-lg font-semibold arabic-text">إجمالي المبيعات</h3>
            <p className="text-2xl font-bold">{formatCurrency(totalSales)}</p>
          </div>
        </div>

        <div className="card-ar bg-gradient-to-r from-purple-500 to-purple-600 text-white">
          <div className="text-center">
            <Package className="w-8 h-8 mx-auto mb-2" />
            <h3 className="text-lg font-semibold arabic-text">عدد عمليات البيع</h3>
            <p className="text-2xl font-bold">{filteredSales.length}</p>
          </div>
        </div>
      </div>

      {/* Sales Table */}
      <div className="card-ar">
        {filteredSales.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 arabic-text">
              {searchTerm || dateFilter || productFilter ? 'لا توجد نتائج' : 'لا توجد مبيعات'}
            </h3>
            <p className="text-gray-600 arabic-text">
              {searchTerm || dateFilter || productFilter ? 'جرب تغيير معايير البحث' : 'لم يتم تسجيل أي مبيعات بعد'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-ar">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الوقت</th>
                  <th>اسم المنتج</th>
                  <th>الكمية</th>
                  <th>سعر الوحدة</th>
                  <th>المجموع</th>
                  <th>رقم الفاتورة</th>
                  <th>اسم الزبون</th>
                  <th>هاتف الزبون</th>
                  <th>نوع الدفع</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.map((sale) => (
                  <tr key={sale.id}>
                    <td>{sale.sale_date}</td>
                    <td>{sale.sale_time}</td>
                    <td className="font-medium">{sale.product_name}</td>
                    <td>{sale.quantity}</td>
                    <td>{formatCurrency(sale.unit_price)}</td>
                    <td className="font-bold">{formatCurrency(sale.total_price)}</td>
                    <td className="text-blue-600">{sale.invoice_number}</td>
                    <td>{sale.customer_name || '-'}</td>
                    <td>{sale.customer_phone || '-'}</td>
                    <td>
                      <span className={sale.is_credit ? 'status-expiring' : 'status-active'}>
                        {sale.is_credit ? 'آجل' : 'نقدي'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Export Button */}
      <div className="flex justify-end">
        <button
          onClick={() => {
            const csvContent = [
              ['التاريخ', 'الوقت', 'اسم المنتج', 'الكمية', 'سعر الوحدة', 'المجموع', 'رقم الفاتورة', 'اسم الزبون', 'هاتف الزبون', 'نوع الدفع'],
              ...filteredSales.map(sale => [
                sale.sale_date,
                sale.sale_time,
                sale.product_name,
                sale.quantity,
                sale.unit_price,
                sale.total_price,
                sale.invoice_number,
                sale.customer_name || '',
                sale.customer_phone || '',
                sale.is_credit ? 'آجل' : 'نقدي'
              ])
            ].map(row => row.join(',')).join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `المبيعات_${new Date().toISOString().split('T')[0]}.csv`;
            link.click();
          }}
          className="btn-primary-ar arabic-text"
        >
          تصدير إلى CSV
        </button>
      </div>
    </div>
  );
};

export default SalesPage;
