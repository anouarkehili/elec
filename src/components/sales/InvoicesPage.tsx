import React, { useState, useEffect } from 'react';
import { CreditCard, Eye, Printer, Trash2, Edit } from 'lucide-react';
import { useGym } from '../../contexts/GymContext';
import { useAuth } from '../../contexts/AuthContext';
import EditInvoiceModal from './EditInvoiceModal.tsx';

interface Invoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  subtotal: number;
  discount: number;
  total: number;
  paid_amount: number;
  is_credit: boolean;
  created_at: string;
  items: InvoiceItem[];
}

interface InvoiceItem {
  id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

const InvoicesPage: React.FC = () => {
  const { gymId } = useGym();
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [editingInvoiceId, setEditingInvoiceId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    loadInvoices();
  }, [gymId]);

  const loadInvoices = async () => {
    try {
      const data = await window.electronAPI.query(`
        SELECT i.*
        FROM invoices i
        WHERE i.gym_id = ?
        ORDER BY i.created_at DESC
      `, [gymId]);
      setInvoices(data);
    } catch (error) {
      console.error('Error loading invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const viewInvoice = async (invoice: Invoice) => {
    try {
      const items = await window.electronAPI.query(`
        SELECT ii.*, p.name as product_name
        FROM invoice_items ii
        JOIN products p ON ii.product_id = p.id
        WHERE ii.invoice_id = ?
      `, [invoice.id]);

      setSelectedInvoice({ ...invoice, items });
      setShowViewModal(true);
    } catch (error) {
      console.error('Error loading invoice details:', error);
    }
  };

  const handleEditInvoice = (invoice: Invoice) => {
    setEditingInvoiceId(invoice.id);
    setShowEditModal(true);
  };

  const handleInvoiceUpdated = () => {
    loadInvoices(); // Reload the invoices list
  };

  const handleDeleteInvoice = async (invoice: Invoice) => {
    const confirmed = await window.electronAPI.showConfirm({
      title: 'تأكيد الحذف',
      message: `هل أنت متأكد من حذف الفاتورة رقم ${invoice.invoice_number}؟\nسيتم إعادة الكميات المباعة إلى المخزون.`,
      buttons: ['إلغاء', 'حذف']
    });

    if (confirmed.response === 1) { // User clicked 'حذف' (Delete)
      try {
        await window.electronAPI.cancelInvoice(invoice.id);
        await loadInvoices(); // Reload the list
        await window.electronAPI.showMessage({
          title: 'تم بنجاح',
          message: 'تم حذف الفاتورة وإعادة الكميات إلى المخزون.'
        });
      } catch (error) {
        console.error('Error deleting invoice:', error);
        await window.electronAPI.showError('خطأ', 'حدث خطأ أثناء حذف الفاتورة.');
      }
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ar-DZ', {
      style: 'currency',
      currency: 'DZD',
      minimumFractionDigits: 0
    }).format(amount);
  };

  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (invoice.customer_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (invoice.customer_phone || '').includes(searchTerm);
    const matchesDate = !dateFilter || invoice.created_at.startsWith(dateFilter);
    return matchesSearch && matchesDate;
  });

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
            إدارة الفواتير
          </h1>
          <p className="text-gray-600 arabic-text">
            إنشاء وإدارة الفواتير
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card-ar">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="form-input-ar"
            placeholder="البحث برقم الفاتورة أو اسم الزبون..."
          />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="form-input-ar"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card-ar">
        {filteredInvoices.length === 0 ? (
          <div className="text-center py-12">
            <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 arabic-text">
              {searchTerm || dateFilter ? 'لا توجد نتائج' : 'لا توجد فواتير'}
            </h3>
            <p className="text-gray-600 arabic-text">
              {searchTerm || dateFilter ? 'جرب تغيير معايير البحث' : 'ابدأ بإنشاء فاتورة جديدة'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-ar">
              <thead>
                <tr>
                  <th>رقم الفاتورة</th>
                  <th>اسم الزبون</th>
                  <th>رقم الهاتف</th>
                  <th>المجموع الفرعي</th>
                  <th>الخصم</th>
                  <th>المجموع الكلي</th>
                  <th>المبلغ المدفوع</th>
                  <th>نوع الدفع</th>
                  <th>التاريخ</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="font-medium">{invoice.invoice_number}</td>
                    <td>{invoice.customer_name || '-'}</td>
                    <td>{invoice.customer_phone || '-'}</td>
                    <td>{formatCurrency(invoice.subtotal)}</td>
                    <td>{formatCurrency(invoice.discount)}</td>
                    <td className="font-bold">{formatCurrency(invoice.total)}</td>
                    <td>{formatCurrency(invoice.paid_amount)}</td>
                    <td>
                      <span className={invoice.is_credit ? 'status-expiring' : 'status-active'}>
                        {invoice.is_credit ? 'آجل' : 'نقدي'}
                      </span>
                    </td>
                    <td>
                      {new Date(invoice.created_at).toLocaleDateString('ar-DZ')}
                    </td>
                    <td>
                      <div className="flex items-center space-x-reverse space-x-2">
                        <button
                          onClick={() => viewInvoice(invoice)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="عرض الفاتورة"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleEditInvoice(invoice)}
                          className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors"
                          title="تعديل الفاتورة"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteInvoice(invoice)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="حذف الفاتورة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => window.print()}
                          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="طباعة الفاتورة"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Invoice Modal */}
      {showViewModal && selectedInvoice && (
        <div className="modal-overlay-ar">
          <div className="modal-content-ar max-w-2xl">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900 arabic-text">
                فاتورة رقم: {selectedInvoice.invoice_number}
              </h2>
              <p className="text-gray-600 arabic-text">
                تاريخ الإنشاء: {new Date(selectedInvoice.created_at).toLocaleDateString('ar-DZ')} - {new Date(selectedInvoice.created_at).toLocaleTimeString('ar-DZ')}
              </p>
            </div>

            {/* Customer Info */}
            {(selectedInvoice.customer_name || selectedInvoice.customer_phone) && (
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-semibold mb-2 arabic-text">بيانات الزبون</h3>
                {selectedInvoice.customer_name && (
                  <p className="arabic-text">الاسم: {selectedInvoice.customer_name}</p>
                )}
                {selectedInvoice.customer_phone && (
                  <p className="arabic-text">الهاتف: {selectedInvoice.customer_phone}</p>
                )}
              </div>
            )}

            {/* Items */}
            <div className="mb-6">
              <h3 className="font-semibold mb-4 arabic-text">تفاصيل المنتجات</h3>
              <table className="table-ar">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>الكمية</th>
                    <th>سعر الوحدة</th>
                    <th>المجموع</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.product_name}</td>
                      <td>{item.quantity}</td>
                      <td>{formatCurrency(item.unit_price)}</td>
                      <td>{formatCurrency(item.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="arabic-text">المجموع الفرعي:</span>
                  <span>{formatCurrency(selectedInvoice.subtotal)}</span>
                </div>
                {selectedInvoice.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="arabic-text">الخصم:</span>
                    <span>-{formatCurrency(selectedInvoice.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold">
                  <span className="arabic-text">المجموع الكلي:</span>
                  <span>{formatCurrency(selectedInvoice.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="arabic-text">المبلغ المدفوع:</span>
                  <span>{formatCurrency(selectedInvoice.paid_amount)}</span>
                </div>
                {selectedInvoice.total > selectedInvoice.paid_amount && (
                  <div className="flex justify-between text-red-600 font-bold">
                    <span className="arabic-text">المبلغ المتبقي:</span>
                    <span>{formatCurrency(selectedInvoice.total - selectedInvoice.paid_amount)}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end space-x-reverse space-x-4">
              <button
                onClick={() => setShowViewModal(false)}
                className="btn-secondary-ar arabic-text"
              >
                إغلاق
              </button>
              <button
                onClick={() => window.print()}
                className="btn-primary-ar arabic-text flex items-center"
              >
                <Printer className="w-4 h-4 ml-2" />
                طباعة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Invoice Modal */}
      <EditInvoiceModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setEditingInvoiceId(null);
        }}
        invoiceId={editingInvoiceId}
        onInvoiceUpdated={handleInvoiceUpdated}
      />
    </div>
  );
};

export default InvoicesPage;
