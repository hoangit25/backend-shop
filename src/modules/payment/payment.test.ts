import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { paymentService } from './payment.service';
import PaymentModel from './payment.model';
import OrderModel from '../order/order.model';
import { vnpayProvider } from './providers/vnpay.provider';
import { codProvider } from './providers/cod.provider';
import { inventoryService } from '../inventory/inventory.service';
import ProductModel from '../product/models/product.model';

describe('PaymentService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.VNP_TMN_CODE = 'TEST_TMN_CODE';
    process.env.VNP_HASH_SECRET = 'TEST_HASH_SECRET_1234567890';
  });

  describe('getProvider', () => {
    it('should return COD, VNPAY', () => {
      expect(paymentService.getProvider('COD')).toBeDefined();
      expect(paymentService.getProvider('VNPAY')).toBeDefined();
    });

    it('should throw error for unsupported provider', () => {
      expect(() => paymentService.getProvider('ZALOPAY' as any)).toThrow('Payment provider "ZALOPAY" is not supported');
    });
  });

  describe('createPayment', () => {
    it('should throw error if order not found', async () => {
      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(null);

      await expect(
        paymentService.createPayment({
          orderId: new Types.ObjectId().toString(),
          provider: 'COD',
        })
      ).rejects.toThrow('Order not found');
    });

    it('should throw error if order is already paid', async () => {
      vi.spyOn(OrderModel, 'findOne').mockResolvedValue({
        _id: new Types.ObjectId(),
        paymentStatus: 'PAID',
        orderStatus: 'CONFIRMED',
      } as any);

      await expect(
        paymentService.createPayment({
          orderId: new Types.ObjectId().toString(),
          provider: 'COD',
        })
      ).rejects.toThrow('Order has already been paid');
    });

    it('should create payment successfully for VNPAY', async () => {
      const orderId = new Types.ObjectId();
      const mockOrder = {
        _id: orderId,
        orderCode: 'ORD-TEST-999',
        pricing: { totalAmount: 500000 },
        paymentStatus: 'PENDING',
        orderStatus: 'PENDING',
        paymentMethod: 'VNPAY',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(PaymentModel, 'findOne').mockResolvedValue(null);
      vi.spyOn(PaymentModel.prototype, 'save').mockImplementation(function (this: any) {
        return Promise.resolve(this);
      });

      const result = await paymentService.createPayment({
        orderId: orderId.toString(),
        provider: 'VNPAY',
        ipAddr: '127.0.0.1',
      });

      expect(result).toBeDefined();
      expect(result.provider).toBe('VNPAY');
      expect(result.paymentUrl).toContain('vnp_SecureHash=');
      expect(result.paymentUrl).toContain('vnp_Amount=50000000'); // 500k * 100
    });
  });

  describe('handleReturn', () => {
    it('should update payment and order to SUCCESS/PAID when return is verified', async () => {
      const orderCode = 'ORD-TEST-888';
      const mockOrder = {
        _id: new Types.ObjectId(),
        orderCode,
        pricing: { totalAmount: 300000 },
        orderStatus: 'PENDING',
        paymentStatus: 'PENDING',
        statusHistory: [],
        save: vi.fn().mockResolvedValue(true),
      };

      const mockPayment = {
        _id: new Types.ObjectId(),
        status: 'PENDING',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(vnpayProvider, 'verifyReturnUrl').mockResolvedValue({
        isSuccess: true,
        isSignatureValid: true,
        orderCode,
        transactionId: '14000123',
        amount: 300000,
        message: 'Success',
        rawResponse: {},
      });

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(PaymentModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue(mockPayment),
      } as any);

      const result = await paymentService.handleReturn('VNPAY', { vnp_TxnRef: orderCode });

      expect(result.isSuccess).toBe(true);
      expect(mockOrder.paymentStatus).toBe('PAID');
      expect(mockOrder.orderStatus).toBe('CONFIRMED');
      expect(mockPayment.status).toBe('SUCCESS');
    });

    it('should restock inventory and cancel order when VNPay payment fails', async () => {
      const orderCode = 'ORD-TEST-777';
      const productId = new Types.ObjectId();
      const mockOrder = {
        _id: new Types.ObjectId(),
        orderCode,
        pricing: { totalAmount: 200000 },
        orderStatus: 'PENDING',
        paymentStatus: 'PENDING',
        stockRestored: false,
        items: [{ productId, variantId: null, quantity: 2 }],
        statusHistory: [],
        save: vi.fn().mockResolvedValue(true),
      };

      const mockPayment = {
        _id: new Types.ObjectId(),
        status: 'PENDING',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(vnpayProvider, 'verifyReturnUrl').mockResolvedValue({
        isSuccess: false,
        isSignatureValid: true,
        orderCode,
        amount: 200000,
        message: 'Giao dịch không thành công',
        rawResponse: {},
      } as any);

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(PaymentModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue(mockPayment),
      } as any);

      const adjustStockSpy = vi
        .spyOn(inventoryService, 'adjustStock')
        .mockResolvedValue({} as any);
      vi.spyOn(ProductModel, 'findByIdAndUpdate').mockResolvedValue({} as any);

      const result = await paymentService.handleReturn('VNPAY', { vnp_TxnRef: orderCode });

      expect(result.isSuccess).toBe(false);
      expect(mockOrder.paymentStatus).toBe('FAILED');
      expect(mockOrder.orderStatus).toBe('CANCELLED');
      expect(mockOrder.stockRestored).toBe(true);
      expect(adjustStockSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'IMPORT', quantity: 2 })
      );
      expect(mockPayment.status).toBe('FAILED');
    });

    it('should not restock twice when a failed payment is retried', async () => {
      const orderCode = 'ORD-TEST-778';
      const productId = new Types.ObjectId();
      const mockOrder = {
        _id: new Types.ObjectId(),
        orderCode,
        pricing: { totalAmount: 100000 },
        orderStatus: 'CANCELLED',
        paymentStatus: 'FAILED',
        stockRestored: true,
        items: [{ productId, variantId: null, quantity: 1 }],
        statusHistory: [],
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(vnpayProvider, 'verifyReturnUrl').mockResolvedValue({
        isSuccess: false,
        isSignatureValid: true,
        orderCode,
        amount: 100000,
        message: 'Giao dịch không thành công',
        rawResponse: {},
      } as any);

      vi.spyOn(OrderModel, 'findOne').mockResolvedValue(mockOrder as any);
      vi.spyOn(PaymentModel, 'findOne').mockReturnValue({
        sort: vi.fn().mockResolvedValue(null),
      } as any);

      const adjustStockSpy = vi
        .spyOn(inventoryService, 'adjustStock')
        .mockResolvedValue({} as any);

      await paymentService.handleReturn('VNPAY', { vnp_TxnRef: orderCode });

      expect(adjustStockSpy).not.toHaveBeenCalled();
      expect(mockOrder.orderStatus).toBe('CANCELLED');
    });
  });
});

