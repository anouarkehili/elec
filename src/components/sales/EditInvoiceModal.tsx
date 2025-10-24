import React, { useState, useEffect, useMemo } from 'react';
import { X, Plus, Minus, User, Calculator, ShoppingCart, Search, Save } from 'lucide-react';
import { useGym } from '../../contexts/GymContext';
import { useAuth } from '../../contexts/AuthContext';

interface Product {
  id: number;
  name: string;
  barcode: string;
  sale_price: number;
  purchase_price: number;
  male_gym_quantity: number;
  female_gym_quantity: number;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
}

interface InvoiceItem {
  id?: number;
  product_id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface Invoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  customer_phone: string;
  customer_id?: number;
  subtotal: number;
  discount: number;
  total: number;
  paid_amount: number;
  is_credit: boolean;
  is_single_session: boolean;
  created_at: string;
  items: InvoiceItem[];
}

interface EditInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: number | null;
  onInvoiceUpdated: () => void;
}

const EditInvoiceModal: React.FC<EditInvoiceModalProps> = ({
  isOpen,
  onClose,
  invoiceId,
  onInvoiceUpdated
}) => {
  const { gymId, gymType } = useGym();
  const { user } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isCredit, setIsCredit] = useState(false);
  const [isSingleSession, setIsSingleSession] = useState(false);
  const [singleSessionPrice, setSingleSessionPrice] = useState(200);
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [invoice, setInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    if (isOpen && invoiceId) {
      loadInvoiceData();
      loadProducts();
      loadCustomers();
    }
  }, [isOpen, invoiceId]);

  const loadInvoiceData = async () => {
    if (!invoiceId) return;

    try {
      setLoading(true);

      const invoiceData = await window.electronAPI.query(`
        SELECT i.*, c.name as customer_name, c.phone as customer_phone
        FROM invoices i
        LEFT JOIN customers c ON i.customer_id = c.id
        WHERE i.id = ?
      `, [invoiceId]);

      if (invoiceData.length === 0) {
        throw new Error('الفاتورة غير موجودة');
      }

      const invoice = invoiceData[0];
      setInvoice(invoice);
      setDiscount(invoice.discount || 0);
      setPaidAmount(invoice.paid_amount || 0);
      setIsCredit(invoice.is_credit === 1);
      setIsSingleSession(invoice.is_single_session === 1);
      setSingleSessionPrice(invoice.subtotal || 200);

      const itemsData = await window.electronAPI.query(`
        SELECT ii.*, p.name as product_name
        FROM invoice_items ii
        JOIN products p ON ii.product_id = p.id
        WHERE ii.invoice_id = ?
      `, [invoiceId]);

      setItems(itemsData.map(item => ({
        id: item.id,
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: item.total_price
      })));

      if (invoice.customer_id) {
        setSelectedCustomer({
          id: invoice.customer_id,
          name: invoice.customer_name,
          phone: invoice.customer_phone
        });
      }

    } catch (error) {
      console.error('Error loading invoice data:', error);
      let errorMessage = 'حدث خطأ غير معروف في تحميل بيانات الفاتورة.';
      if (error instanceof Error) {
        errorMessage = 'حدث خطأ في تحميل بيانات الفاتورة: ' + error.message;
      } else if (typeof error === 'string') {
        errorMessage = 'حدث خطأ في تحميل بيانات الفاتورة: ' + error;
      }
      await window.electronAPI.showMessage({
        title: 'خطأ',
        message: errorMessage
      });
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const data = await window.electronAPI.query(`
        SELECT id, name, barcode, sale_price, purchase_price, male_gym_quantity, female_gym_quantity
        FROM products
        WHERE male_gym_quantity + female_gym_quantity > 0
        ORDER BY name
      `);
      setProducts(data);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadCustomers = async () => {
    try {
      const data = await window.electronAPI.query(`
        SELECT id, name, phone
        FROM customers
        WHERE gym_id = ?
        ORDER BY name
      `, [gymId]);
      setCustomers(data);
    } catch (error) {
      console.error('Error loading customers:', error);
    }
  };

  // تعديل هذه الدالة لإظهار رسالة بدلاً من إضافة المنتج
  const addProductToInvoice = (product: Product) => {
    window.electronAPI.showMessage({
      title: 'ميزة غير متوفرة',
      message: 'ميزة تعديل الفواتير غير متوفرة حالياً.',
    });
  };

  const updateItemQuantity = (index: number, quantity: number) => {
    // لا تفعل شيئًا، فقط اعرض رسالة إذا كنت تريد
  };

  const removeItem = (index: number) => {
    // لا تفعل شيئًا، فقط اعرض رسالة إذا كنت تريد
  };

  const calculateSubtotal = () => {
    if (isSingleSession) {
      return singleSessionPrice;
    }
    return items.reduce((sum, item) => sum + item.total_price, 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    return subtotal - discount;
  };
  
  const subtotal = useMemo(calculateSubtotal, [items, isSingleSession, singleSessionPrice]);
  const total = useMemo(calculateTotal, [subtotal, discount]);

  // تعديل هذه الدالة لإظهار رسالة بدلاً من الحفظ
  const handleSave = async () => {
    await window.electronAPI.showMessage({
      title: 'ميزة غير متوفرة',
      message: 'ميزة تعديل الفواتير غير متوفرة حالياً.',
    });
  };

  const filteredProducts = useMemo(() => {
    return products.filter(p =>
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.barcode.toLowerCase().includes(productSearch.toLowerCase())
    );
  }, [products, productSearch]);

  const filteredCustomers = useMemo(() => {
    return customers.filter(c =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.phone.includes(customerSearch)
    );
  }, [customers, customerSearch]);


  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center border-b pb-3 mb-4">
          <h2 className="text-2xl font-bold text-gray-800">تعديل الفاتورة</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X size={24} />
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-64">
            <span className="text-gray-500">جاري تحميل بيانات الفاتورة...</span>
          </div>
        ) : (
          <div>
            {/* Customer Section */}
            <div className="mb-4">
              <label className="block text-gray-700 font-medium mb-2">العميل</label>
              <div className="relative">
                <div className="flex items-center border rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                  <User size={20} className="text-gray-400 mx-3" />
                  <input
                    type="text"
                    className="flex-grow p-2 outline-none"
                    placeholder="ابحث عن عميل بالاسم أو الهاتف"
                    value={selectedCustomer ? selectedCustomer.name : customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer(null);
                    }}
                  />
                  {selectedCustomer && (
                    <button
                      onClick={() => {
                        setSelectedCustomer(null);
                        setCustomerSearch('');
                      }}
                      className="text-red-500 hover:text-red-700 p-2"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                {!selectedCustomer && customerSearch && (
                  <ul className="absolute z-10 w-full bg-white border border-gray-300 rounded-lg mt-1 max-h-48 overflow-y-auto shadow-lg">
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map(customer => (
                        <li
                          key={customer.id}
                          className="p-2 cursor-pointer hover:bg-gray-200 border-b last:border-b-0"
                          onClick={() => {
                            setSelectedCustomer(customer);
                            setCustomerSearch('');
                          }}
                        >
                          {customer.name} - {customer.phone}
                        </li>
                      ))
                    ) : (
                      <li className="p-2 text-gray-500">لا يوجد عملاء مطابقون</li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            {/* Single Session or Products Section */}
            <div className="mb-4 flex items-center">
              <input
                type="checkbox"
                id="single-session"
                checked={isSingleSession}
                onChange={(e) => {
                  setIsSingleSession(e.target.checked);
                  if (e.target.checked) {
                    setItems([]); // Clear products if single session is checked
                  }
                }}
                className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 mr-2"
              />
              <label htmlFor="single-session" className="text-gray-700 font-medium">فاتورة جلسة فردية</label>
              {isSingleSession && (
                <div className="ml-4 flex items-center">
                  <Calculator size={18} className="text-gray-400 ml-2" />
                  <input
                    type="number"
                    value={singleSessionPrice}
                    onChange={(e) => setSingleSessionPrice(Number(e.target.value))}
                    className="w-24 p-1 border rounded text-center"
                  />
                  <span className="text-gray-600 ml-2">د.ج</span>
                </div>
              )}
            </div>

            {!isSingleSession && (
              <>
                <div className="mb-4">
                  <button
                    onClick={() => setShowProductSelector(!showProductSelector)}
                    className="flex items-center justify-center w-full px-4 py-2 border rounded-lg text-blue-600 border-blue-600 hover:bg-blue-50 transition"
                  >
                    <Plus size={20} className="ml-2" />
                    إضافة منتج
                  </button>
                </div>

                {/* Product Selector */}
                {showProductSelector && (
                  <div className="mb-4 border p-4 rounded-lg bg-gray-50">
                    <div className="relative mb-3">
                      <Search size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="ابحث عن منتج بالاسم أو الباركود"
                        className="w-full p-2 pl-10 border rounded-lg"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                      />
                    </div>
                    <ul className="max-h-48 overflow-y-auto">
                      {filteredProducts.length > 0 ? (
                        filteredProducts.map(product => (
                          <li
                            key={product.id}
                            className="flex items-center justify-between p-2 border-b last:border-b-0 cursor-pointer hover:bg-gray-200"
                            onClick={() => {
                              addProductToInvoice(product);
                              setProductSearch('');
                              setShowProductSelector(false);
                            }}
                          >
                            <span>{product.name}</span>
                            <span className="text-sm text-gray-600">{product.sale_price.toFixed(2)} د.ج</span>
                          </li>
                        ))
                      ) : (
                        <li className="p-2 text-gray-500">لا يوجد منتجات متاحة</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Invoice Items Table */}
                <div className="mb-4">
                  <h3 className="text-lg font-semibold mb-2 flex items-center">
                    <ShoppingCart size={20} className="ml-2" />
                    المنتجات المضافة
                  </h3>
                  {items.length === 0 ? (
                    <p className="text-center text-gray-500">لا يوجد منتجات في الفاتورة.</p>
                  ) : (
                    <table className="min-w-full bg-white rounded-lg shadow-sm">
                      <thead>
                        <tr className="bg-gray-100 text-gray-600 uppercase text-sm leading-normal">
                          <th className="py-3 px-4 text-left">المنتج</th>
                          <th className="py-3 px-4 text-center">الكمية</th>
                          <th className="py-3 px-4 text-right">السعر</th>
                          <th className="py-3 px-4 text-right">الإجمالي</th>
                          <th className="py-3 px-4 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="text-gray-600 text-sm font-light">
                        {items.map((item, index) => (
                          <tr key={item.product_id} className="border-b border-gray-200 hover:bg-gray-100">
                            <td className="py-3 px-4 text-left">{item.product_name}</td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center">
                                <button onClick={() => updateItemQuantity(index, item.quantity - 1)} className="p-1 text-gray-500 hover:text-red-500">
                                  <Minus size={16} />
                                </button>
                                <span className="mx-2 font-bold w-6 text-center">{item.quantity}</span>
                                <button onClick={() => updateItemQuantity(index, item.quantity + 1)} className="p-1 text-gray-500 hover:text-green-500">
                                  <Plus size={16} />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">{item.unit_price.toFixed(2)} د.ج</td>
                            <td className="py-3 px-4 text-right font-semibold">{item.total_price.toFixed(2)} د.ج</td>
                            <td className="py-3 px-4 text-center">
                              <button onClick={() => removeItem(index)} className="text-red-500 hover:text-red-700">
                                <X size={18} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}

            {/* Totals Section */}
            <div className="mb-4 p-4 border rounded-lg bg-gray-50">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-700 font-semibold">المجموع الفرعي:</span>
                <span className="text-lg font-bold text-gray-800">{subtotal.toFixed(2)} د.ج</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-gray-700 font-semibold">الخصم:</label>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="w-24 p-1 border rounded text-center"
                />
              </div>
              <div className="flex justify-between items-center mb-2 font-bold text-xl text-blue-600 border-t pt-2 mt-2">
                <span>الإجمالي:</span>
                <span>{total.toFixed(2)} د.ج</span>
              </div>
            </div>

            {/* Payment Section */}
            <div className="mb-4 p-4 border rounded-lg bg-gray-50">
              <div className="flex items-center mb-2">
                <input
                  type="checkbox"
                  id="is-credit"
                  checked={isCredit}
                  onChange={(e) => setIsCredit(e.target.checked)}
                  className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 mr-2"
                />
                <label htmlFor="is-credit" className="text-gray-700 font-medium">فاتورة بالدين</label>
              </div>
              {!isCredit && (
                <div className="flex justify-between items-center">
                  <label className="text-gray-700 font-semibold">المبلغ المدفوع:</label>
                  <input
                    type="number"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(Number(e.target.value))}
                    className="w-24 p-1 border rounded text-center"
                    min="0"
                  />
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-4 mt-6">
              <button
                onClick={onClose}
                className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 transition"
                disabled={loading}
              >
                إلغاء
              </button>
              <button
                onClick={handleSave}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center"
                disabled={loading}
              >
                {loading ? 'جاري الحفظ...' : (
                  <>
                    <Save size={20} className="ml-2" />
                    حفظ الفاتورة
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EditInvoiceModal;