import { useCallback, useEffect, useReducer, useRef } from "react";
import { productApi, type Product } from "../../../lib/product-api";

type ProductDetailState = {
  product: Product | null;
  loading: boolean;
  error: string | null;
};

type ProductDetailAction =
  | { type: "loading" }
  | { type: "success"; product: Product }
  | { type: "error"; message: string }
  | { type: "reset" };

const initialState: ProductDetailState = {
  product: null,
  loading: true,
  error: null,
};

function productDetailReducer(
  state: ProductDetailState,
  action: ProductDetailAction,
): ProductDetailState {
  switch (action.type) {
    case "loading":
      return { product: null, loading: true, error: null };
    case "success":
      return { product: action.product, loading: false, error: null };
    case "error":
      return { product: null, loading: false, error: action.message };
    case "reset":
      return initialState;
    default:
      return state;
  }
}

export function useProductDetail(
  productId: string | undefined,
  organizationId: string | undefined,
  initialProduct: Product | null,
) {
  const [state, dispatch] = useReducer(productDetailReducer, {
    product: initialProduct?.id === productId ? initialProduct : null,
    loading: initialProduct?.id !== productId,
    error: null,
  });
  const requestSequence = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestSequence.current;
    if (!productId || !organizationId) {
      dispatch({ type: "reset" });
      return;
    }
    if (initialProduct?.id === productId) {
      dispatch({ type: "success", product: initialProduct });
      return;
    }

    dispatch({ type: "loading" });
    try {
      const product = await productApi.get(organizationId, productId);
      if (requestId === requestSequence.current) {
        dispatch({ type: "success", product });
      }
    } catch (caught) {
      if (requestId === requestSequence.current) {
        dispatch({
          type: "error",
          message:
            caught instanceof Error
              ? caught.message
              : "Unable to load this product.",
        });
      }
    }
  }, [initialProduct, organizationId, productId]);

  useEffect(() => {
    void refresh();
    return () => {
      requestSequence.current += 1;
    };
  }, [refresh]);

  return { ...state, refresh };
}
