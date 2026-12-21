// \0rolldown/runtime.js
var e = (e, t) => () => (t || (e((t = { exports: {} }).exports, t, t.exports), e = null), t.exports), t = /* @__PURE__ */ e(((e) => {
	function t(e, t) {
		var n = e.length;
		for (e.push(t); 0 < n;) {
			var r = n - 1 >>> 1, a = e[r];
			if (0 < i(a, t)) e[r] = t, e[n] = a, n = r;
			else break;
		}
	}
	function n(e) {
		return e.length === 0 ? null : e[0];
	}
	function r(e) {
		if (e.length === 0) return null;
		var t = e[0], n = e.pop();
		if (n !== t) {
			e[0] = n;
			for (var r = 0, a = e.length, o = a >>> 1; r < o;) {
				var s = 2 * (r + 1) - 1, c = e[s], l = s + 1, u = e[l];
				if (0 > i(c, n)) l < a && 0 > i(u, c) ? (e[r] = u, e[l] = n, r = l) : (e[r] = c, e[s] = n, r = s);
				else if (l < a && 0 > i(u, n)) e[r] = u, e[l] = n, r = l;
				else break;
			}
		}
		return t;
	}
	function i(e, t) {
		var n = e.sortIndex - t.sortIndex;
		return n === 0 ? e.id - t.id : n;
	}
	if (e.unstable_now = void 0, typeof performance == "object" && typeof performance.now == "function") {
		var a = performance;
		e.unstable_now = function() {
			return a.now();
		};
	} else {
		var o = Date, s = o.now();
		e.unstable_now = function() {
			return o.now() - s;
		};
	}
	var c = [], l = [], u = 1, d = null, f = 3, p = !1, m = !1, h = !1, g = !1, _ = typeof setTimeout == "function" ? setTimeout : null, v = typeof clearTimeout == "function" ? clearTimeout : null, y = typeof setImmediate < "u" ? setImmediate : null;
	function b(e) {
		for (var i = n(l); i !== null;) {
			if (i.callback === null) r(l);
			else if (i.startTime <= e) r(l), i.sortIndex = i.expirationTime, t(c, i);
			else break;
			i = n(l);
		}
	}
	function x(e) {
		if (h = !1, b(e), !m) {
			if (n(c) !== null) m = !0, S || (S = !0, O());
			else {
				var t = n(l);
				t !== null && A(x, t.startTime - e);
			}
		}
	}
	var S = !1, C = -1, w = 5, T = -1;
	function E() {
		return g ? !0 : !(e.unstable_now() - T < w);
	}
	function D() {
		if (g = !1, S) {
			var t = e.unstable_now();
			T = t;
			var i = !0;
			try {
				e: {
					m = !1, h && (h = !1, v(C), C = -1), p = !0;
					var a = f;
					try {
						t: {
							for (b(t), d = n(c); d !== null && !(d.expirationTime > t && E());) {
								var o = d.callback;
								if (typeof o == "function") {
									d.callback = null, f = d.priorityLevel;
									var s = o(d.expirationTime <= t);
									if (t = e.unstable_now(), typeof s == "function") {
										d.callback = s, b(t), i = !0;
										break t;
									}
									d === n(c) && r(c), b(t);
								} else r(c);
								d = n(c);
							}
							if (d !== null) i = !0;
							else {
								var u = n(l);
								u !== null && A(x, u.startTime - t), i = !1;
							}
						}
						break e;
					} finally {
						d = null, f = a, p = !1;
					}
					i = void 0;
				}
			} finally {
				i ? O() : S = !1;
			}
		}
	}
	var O;
	if (typeof y == "function") O = function() {
		y(D);
	};
	else if (typeof MessageChannel < "u") {
		var k = new MessageChannel(), ee = k.port2;
		k.port1.onmessage = D, O = function() {
			ee.postMessage(null);
		};
	} else O = function() {
		_(D, 0);
	};
	function A(t, n) {
		C = _(function() {
			t(e.unstable_now());
		}, n);
	}
	e.unstable_IdlePriority = 5, e.unstable_ImmediatePriority = 1, e.unstable_LowPriority = 4, e.unstable_NormalPriority = 3, e.unstable_Profiling = null, e.unstable_UserBlockingPriority = 2, e.unstable_cancelCallback = function(e) {
		e.callback = null;
	}, e.unstable_forceFrameRate = function(e) {
		0 > e || 125 < e ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : w = 0 < e ? Math.floor(1e3 / e) : 5;
	}, e.unstable_getCurrentPriorityLevel = function() {
		return f;
	}, e.unstable_next = function(e) {
		switch (f) {
			case 1:
			case 2:
			case 3:
				var t = 3;
				break;
			default: t = f;
		}
		var n = f;
		f = t;
		try {
			return e();
		} finally {
			f = n;
		}
	}, e.unstable_requestPaint = function() {
		g = !0;
	}, e.unstable_runWithPriority = function(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 3:
			case 4:
			case 5: break;
			default: e = 3;
		}
		var n = f;
		f = e;
		try {
			return t();
		} finally {
			f = n;
		}
	}, e.unstable_scheduleCallback = function(r, i, a) {
		var o = e.unstable_now();
		switch (typeof a == "object" && a ? (a = a.delay, a = typeof a == "number" && 0 < a ? o + a : o) : a = o, r) {
			case 1:
				var s = -1;
				break;
			case 2:
				s = 250;
				break;
			case 5:
				s = 0x3fffffff;
				break;
			case 4:
				s = 1e4;
				break;
			default: s = 5e3;
		}
		return s = a + s, r = {
			id: u++,
			callback: i,
			priorityLevel: r,
			startTime: a,
			expirationTime: s,
			sortIndex: -1
		}, a > o ? (r.sortIndex = a, t(l, r), n(c) === null && r === n(l) && (h ? (v(C), C = -1) : h = !0, A(x, a - o))) : (r.sortIndex = s, t(c, r), m || p || (m = !0, S || (S = !0, O()))), r;
	}, e.unstable_shouldYield = E, e.unstable_wrapCallback = function(e) {
		var t = f;
		return function() {
			var n = f;
			f = t;
			try {
				return e.apply(this, arguments);
			} finally {
				f = n;
			}
		};
	};
})), n = /* @__PURE__ */ e(((e, n) => {
	n.exports = t();
})), r = /* @__PURE__ */ e(((e) => {
	var t = Symbol.for("react.transitional.element"), n = Symbol.for("react.portal"), r = Symbol.for("react.fragment"), i = Symbol.for("react.strict_mode"), a = Symbol.for("react.profiler"), o = Symbol.for("react.consumer"), s = Symbol.for("react.context"), c = Symbol.for("react.forward_ref"), l = Symbol.for("react.suspense"), u = Symbol.for("react.memo"), d = Symbol.for("react.lazy"), f = Symbol.for("react.activity"), p = Symbol.for("react.view_transition"), m = Symbol.iterator;
	function h(e) {
		return typeof e != "object" || !e ? null : (e = m && e[m] || e["@@iterator"], typeof e == "function" ? e : null);
	}
	var g = {
		isMounted: function() {
			return !1;
		},
		enqueueForceUpdate: function() {},
		enqueueReplaceState: function() {},
		enqueueSetState: function() {}
	}, _ = Object.assign, v = {};
	function y(e, t, n) {
		this.props = e, this.context = t, this.refs = v, this.updater = n || g;
	}
	y.prototype.isReactComponent = {}, y.prototype.setState = function(e, t) {
		if (typeof e != "object" && typeof e != "function" && e != null) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
		this.updater.enqueueSetState(this, e, t, "setState");
	}, y.prototype.forceUpdate = function(e) {
		this.updater.enqueueForceUpdate(this, e, "forceUpdate");
	};
	function b() {}
	b.prototype = y.prototype;
	function x(e, t, n) {
		this.props = e, this.context = t, this.refs = v, this.updater = n || g;
	}
	var S = x.prototype = new b();
	S.constructor = x, _(S, y.prototype), S.isPureReactComponent = !0;
	var C = Array.isArray;
	function w() {}
	var T = {
		H: null,
		A: null,
		T: null,
		S: null
	}, E = Object.prototype.hasOwnProperty;
	function D(e, n, r) {
		var i = r.ref;
		return {
			$$typeof: t,
			type: e,
			key: n,
			ref: i === void 0 ? null : i,
			props: r
		};
	}
	function O(e, t) {
		return D(e.type, t, e.props);
	}
	function k(e) {
		return typeof e == "object" && !!e && e.$$typeof === t;
	}
	function ee(e) {
		var t = {
			"=": "=0",
			":": "=2"
		};
		return "$" + e.replace(/[=:]/g, function(e) {
			return t[e];
		});
	}
	var A = /\/+/g;
	function te(e, t) {
		return typeof e == "object" && e && e.key != null ? ee("" + e.key) : t.toString(36);
	}
	function j(e) {
		switch (e.status) {
			case "fulfilled": return e.value;
			case "rejected": throw e.reason;
			default: switch (typeof e.status == "string" ? e.then(w, w) : (e.status = "pending", e.then(function(t) {
				e.status === "pending" && (e.status = "fulfilled", e.value = t);
			}, function(t) {
				e.status === "pending" && (e.status = "rejected", e.reason = t);
			})), e.status) {
				case "fulfilled": return e.value;
				case "rejected": throw e.reason;
			}
		}
		throw e;
	}
	function M(e, r, i, a, o) {
		var s = typeof e;
		(s === "undefined" || s === "boolean") && (e = null);
		var c = !1;
		if (e === null) c = !0;
		else switch (s) {
			case "bigint":
			case "string":
			case "number":
				c = !0;
				break;
			case "object": switch (e.$$typeof) {
				case t:
				case n:
					c = !0;
					break;
				case d: return c = e._init, M(c(e._payload), r, i, a, o);
			}
		}
		if (c) return o = o(e), c = a === "" ? "." + te(e, 0) : a, C(o) ? (i = "", c != null && (i = c.replace(A, "$&/") + "/"), M(o, r, i, "", function(e) {
			return e;
		})) : o != null && (k(o) && (o = O(o, i + (o.key == null || e && e.key === o.key ? "" : ("" + o.key).replace(A, "$&/") + "/") + c)), r.push(o)), 1;
		c = 0;
		var l = a === "" ? "." : a + ":";
		if (C(e)) for (var u = 0; u < e.length; u++) a = e[u], s = l + te(a, u), c += M(a, r, i, s, o);
		else if (u = h(e), typeof u == "function") for (e = u.call(e), u = 0; !(a = e.next()).done;) a = a.value, s = l + te(a, u++), c += M(a, r, i, s, o);
		else if (s === "object") {
			if (typeof e.then == "function") return M(j(e), r, i, a, o);
			throw r = String(e), Error("Objects are not valid as a React child (found: " + (r === "[object Object]" ? "object with keys {" + Object.keys(e).join(", ") + "}" : r) + "). If you meant to render a collection of children, use an array instead.");
		}
		return c;
	}
	function ne(e, t, n) {
		if (e == null) return e;
		var r = [], i = 0;
		return M(e, r, "", "", function(e) {
			return t.call(n, e, i++);
		}), r;
	}
	function re(e) {
		if (e._status === -1) {
			var t = (0, e._result)();
			t.then(function(n) {
				(e._status === 0 || e._status === -1) && (e._status = 1, e._result = n, t.status === void 0 && (t.status = "fulfilled", t.value = n));
			}, function(n) {
				(e._status === 0 || e._status === -1) && (e._status = 2, e._result = n, t.status === void 0 && (t.status = "rejected", t.reason = n));
			}), e._status === -1 && (e._status = 0, e._result = t);
		}
		if (e._status === 1) return e._result.default;
		throw e._result;
	}
	var ie = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	};
	function ae(e) {
		var t = T.T, n = {};
		n.types = t === null ? null : t.types, T.T = n;
		try {
			var r = e(), i = T.S;
			i !== null && i(n, r), typeof r == "object" && r && typeof r.then == "function" && r.then(w, ie);
		} catch (e) {
			ie(e);
		} finally {
			t !== null && n.types !== null && (t.types = n.types), T.T = t;
		}
	}
	function oe(e) {
		var t = T.T;
		if (t !== null) {
			var n = t.types;
			n === null ? t.types = [e] : n.indexOf(e) === -1 && n.push(e);
		} else ae(oe.bind(null, e));
	}
	var se = {
		map: ne,
		forEach: function(e, t, n) {
			ne(e, function() {
				t.apply(this, arguments);
			}, n);
		},
		count: function(e) {
			var t = 0;
			return ne(e, function() {
				t++;
			}), t;
		},
		toArray: function(e) {
			return ne(e, function(e) {
				return e;
			}) || [];
		},
		only: function(e) {
			if (!k(e)) throw Error("React.Children.only expected to receive a single React element child.");
			return e;
		}
	};
	e.Activity = f, e.Children = se, e.Component = y, e.Fragment = r, e.Profiler = a, e.PureComponent = x, e.StrictMode = i, e.Suspense = l, e.ViewTransition = p, e.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = T, e.__COMPILER_RUNTIME = {
		__proto__: null,
		c: function(e) {
			return T.H.useMemoCache(e);
		}
	}, e.addTransitionType = oe, e.cache = function(e) {
		return function() {
			return e.apply(null, arguments);
		};
	}, e.cacheSignal = function() {
		return null;
	}, e.cloneElement = function(e, t, n) {
		if (e == null) throw Error("The argument must be a React element, but you passed " + e + ".");
		var r = _({}, e.props), i = e.key;
		if (t != null) for (a in t.key !== void 0 && (i = "" + t.key), t) !E.call(t, a) || a === "key" || a === "__self" || a === "__source" || a === "ref" && t.ref === void 0 || (r[a] = t[a]);
		var a = arguments.length - 2;
		if (a === 1) r.children = n;
		else if (1 < a) {
			for (var o = Array(a), s = 0; s < a; s++) o[s] = arguments[s + 2];
			r.children = o;
		}
		return D(e.type, i, r);
	}, e.createContext = function(e) {
		return e = {
			$$typeof: s,
			_currentValue: e,
			_currentValue2: e,
			_threadCount: 0,
			Provider: null,
			Consumer: null
		}, e.Provider = e, e.Consumer = {
			$$typeof: o,
			_context: e
		}, e;
	}, e.createElement = function(e, t, n) {
		var r, i = {}, a = null;
		if (t != null) for (r in t.key !== void 0 && (a = "" + t.key), t) E.call(t, r) && r !== "key" && r !== "__self" && r !== "__source" && (i[r] = t[r]);
		var o = arguments.length - 2;
		if (o === 1) i.children = n;
		else if (1 < o) {
			for (var s = Array(o), c = 0; c < o; c++) s[c] = arguments[c + 2];
			i.children = s;
		}
		if (e && e.defaultProps) for (r in o = e.defaultProps, o) i[r] === void 0 && (i[r] = o[r]);
		return D(e, a, i);
	}, e.createRef = function() {
		return { current: null };
	}, e.forwardRef = function(e) {
		return {
			$$typeof: c,
			render: e
		};
	}, e.isValidElement = k, e.lazy = function(e) {
		return {
			$$typeof: d,
			_payload: {
				_status: -1,
				_result: e
			},
			_init: re
		};
	}, e.memo = function(e, t) {
		return {
			$$typeof: u,
			type: e,
			compare: t === void 0 ? null : t
		};
	}, e.startTransition = ae, e.unstable_useCacheRefresh = function() {
		return T.H.useCacheRefresh();
	}, e.use = function(e) {
		return T.H.use(e);
	}, e.useActionState = function(e, t, n) {
		return T.H.useActionState(e, t, n);
	}, e.useCallback = function(e, t) {
		return T.H.useCallback(e, t);
	}, e.useContext = function(e) {
		return T.H.useContext(e);
	}, e.useDebugValue = function() {}, e.useDeferredValue = function(e, t) {
		return T.H.useDeferredValue(e, t);
	}, e.useEffect = function(e, t) {
		return T.H.useEffect(e, t);
	}, e.useEffectEvent = function(e) {
		return T.H.useEffectEvent(e);
	}, e.useId = function() {
		return T.H.useId();
	}, e.useImperativeHandle = function(e, t, n) {
		return T.H.useImperativeHandle(e, t, n);
	}, e.useInsertionEffect = function(e, t) {
		return T.H.useInsertionEffect(e, t);
	}, e.useLayoutEffect = function(e, t) {
		return T.H.useLayoutEffect(e, t);
	}, e.useMemo = function(e, t) {
		return T.H.useMemo(e, t);
	}, e.useOptimistic = function(e, t) {
		return T.H.useOptimistic(e, t);
	}, e.useReducer = function(e, t, n) {
		return T.H.useReducer(e, t, n);
	}, e.useRef = function(e) {
		return T.H.useRef(e);
	}, e.useState = function(e) {
		return T.H.useState(e);
	}, e.useSyncExternalStore = function(e, t, n) {
		return T.H.useSyncExternalStore(e, t, n);
	}, e.useTransition = function() {
		return T.H.useTransition();
	}, e.version = "19.3.1";
})), i = /* @__PURE__ */ e(((e, t) => {
	t.exports = r();
})), a = /* @__PURE__ */ e(((e) => {
	var t = i();
	function n(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function r() {}
	var a = {
		d: {
			f: r,
			r: function() {
				throw Error(n(522));
			},
			D: r,
			C: r,
			L: r,
			m: r,
			X: r,
			S: r,
			M: r
		},
		p: 0,
		findDOMNode: null
	}, o = Symbol.for("react.portal"), s = Symbol.for("react.recoverable"), c = Symbol.for("react.optimistic_key");
	function l(e, t, n) {
		var r = 3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
		return {
			$$typeof: o,
			key: r == null ? null : r === c ? c : "" + r,
			children: e,
			containerInfo: t,
			implementation: n
		};
	}
	var u = t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	function d(e, t) {
		if (e === "font") return "";
		if (typeof t == "string") return t === "use-credentials" ? t : "";
	}
	e.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = a, e.browser = function(e) {
		return {
			$$typeof: s,
			_reason: e
		};
	}, e.createPortal = function(e, t) {
		var r = 2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
		if (!t || t.nodeType !== 1 && t.nodeType !== 9 && t.nodeType !== 11) throw Error(n(299));
		return l(e, t, null, r);
	}, e.flushSync = function(e) {
		var t = u.T, n = a.p;
		try {
			if (u.T = null, a.p = 2, e) return e();
		} finally {
			u.T = t, a.p = n, a.d.f();
		}
	}, e.preconnect = function(e, t) {
		typeof e == "string" && (t ? (t = t.crossOrigin, t = typeof t == "string" ? t === "use-credentials" ? t : "" : void 0) : t = null, a.d.C(e, t));
	}, e.prefetchDNS = function(e) {
		typeof e == "string" && a.d.D(e);
	}, e.preinit = function(e, t) {
		if (typeof e == "string" && t && typeof t.as == "string") {
			var n = t.as, r = d(n, t.crossOrigin), i = typeof t.integrity == "string" ? t.integrity : void 0, o = typeof t.fetchPriority == "string" ? t.fetchPriority : void 0;
			n === "style" ? a.d.S(e, typeof t.precedence == "string" ? t.precedence : void 0, {
				crossOrigin: r,
				integrity: i,
				fetchPriority: o
			}) : n === "script" && a.d.X(e, {
				crossOrigin: r,
				integrity: i,
				fetchPriority: o,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0
			});
		}
	}, e.preinitModule = function(e, t) {
		if (typeof e == "string") {
			if (typeof t == "object" && t) {
				if (t.as == null || t.as === "script") {
					var n = d(t.as, t.crossOrigin);
					a.d.M(e, {
						crossOrigin: n,
						integrity: typeof t.integrity == "string" ? t.integrity : void 0,
						nonce: typeof t.nonce == "string" ? t.nonce : void 0,
						fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
					});
				}
			} else t ?? a.d.M(e);
		}
	}, e.preload = function(e, t) {
		if (typeof e == "string" && typeof t == "object" && t && typeof t.as == "string") {
			var n = t.as, r = d(n, t.crossOrigin);
			a.d.L(e, n, {
				crossOrigin: r,
				integrity: typeof t.integrity == "string" ? t.integrity : void 0,
				nonce: typeof t.nonce == "string" ? t.nonce : void 0,
				type: typeof t.type == "string" ? t.type : void 0,
				fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0,
				referrerPolicy: typeof t.referrerPolicy == "string" ? t.referrerPolicy : void 0,
				imageSrcSet: typeof t.imageSrcSet == "string" ? t.imageSrcSet : void 0,
				imageSizes: typeof t.imageSizes == "string" ? t.imageSizes : void 0,
				media: typeof t.media == "string" ? t.media : void 0
			});
		}
	}, e.preloadModule = function(e, t) {
		if (typeof e == "string") {
			if (t) {
				var n = d(t.as, t.crossOrigin);
				a.d.m(e, {
					as: typeof t.as == "string" && t.as !== "script" ? t.as : void 0,
					crossOrigin: n,
					integrity: typeof t.integrity == "string" ? t.integrity : void 0,
					nonce: typeof t.nonce == "string" ? t.nonce : void 0,
					fetchPriority: typeof t.fetchPriority == "string" ? t.fetchPriority : void 0
				});
			} else a.d.m(e);
		}
	}, e.requestFormReset = function(e) {
		a.d.r(e);
	}, e.unstable_batchedUpdates = function(e, t) {
		return e(t);
	}, e.useFormState = function(e, t, n) {
		return u.H.useFormState(e, t, n);
	}, e.useFormStatus = function() {
		return u.H.useHostTransitionStatus();
	}, e.version = "19.3.1";
})), o = /* @__PURE__ */ e(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = a();
})), s = /* @__PURE__ */ e(((e) => {
	var t = n(), r = i(), a = o();
	function s(e) {
		var t = "https://react.dev/errors/" + e;
		if (1 < arguments.length) {
			t += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var n = 2; n < arguments.length; n++) t += "&args[]=" + encodeURIComponent(arguments[n]);
		}
		return "Minified React error #" + e + "; visit " + t + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function c(e) {
		return !(!e || e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11);
	}
	function l(e) {
		for (var t = e, n = t; n && !n.alternate;) t = n, t.flags & 4098 && (e = t.return), n = t.return;
		for (; t.return;) t = t.return;
		return t.tag === 3 ? e : null;
	}
	function u(e) {
		if (e.tag === 13) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
		}
		return null;
	}
	function d(e) {
		if (e.tag === 31) {
			var t = e.memoizedState;
			if (t === null && (e = e.alternate, e !== null && (t = e.memoizedState)), t !== null) return t.dehydrated;
		}
		return null;
	}
	function f(e) {
		if (l(e) !== e) throw Error(s(188));
	}
	function p(e) {
		var t = e.alternate;
		if (!t) {
			if (t = l(e), t === null) throw Error(s(188));
			return t === e ? e : null;
		}
		for (var n = e, r = t;;) {
			var i = n.return;
			if (i === null) break;
			var a = i.alternate;
			if (a === null) {
				if (r = i.return, r !== null) {
					n = r;
					continue;
				}
				break;
			}
			if (i.child === a.child) {
				for (a = i.child; a;) {
					if (a === n) return f(i), e;
					if (a === r) return f(i), t;
					a = a.sibling;
				}
				throw Error(s(188));
			}
			if (n.return !== r.return) n = i, r = a;
			else {
				for (var o = !1, c = i.child; c;) {
					if (c === n) {
						o = !0, n = i, r = a;
						break;
					}
					if (c === r) {
						o = !0, r = i, n = a;
						break;
					}
					c = c.sibling;
				}
				if (!o) {
					for (c = a.child; c;) {
						if (c === n) {
							o = !0, n = a, r = i;
							break;
						}
						if (c === r) {
							o = !0, r = a, n = i;
							break;
						}
						c = c.sibling;
					}
					if (!o) throw Error(s(189));
				}
			}
			if (n.alternate !== r) throw Error(s(190));
		}
		if (n.tag !== 3) throw Error(s(188));
		return n.stateNode.current === n ? e : t;
	}
	function m(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e;
		for (e = e.child; e !== null;) {
			if (t = m(e), t !== null) return t;
			e = e.sibling;
		}
		return null;
	}
	function h(e, t, n, r, i, a) {
		for (; e !== null;) {
			if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && n(e, r, i, a) || (e.tag !== 22 || e.memoizedState === null) && (t || e.tag !== 5 && e.tag !== 27) && h(e.child, t, n, r, i, a)) return !0;
			e = e.sibling;
		}
		return !1;
	}
	function g(e) {
		for (e = e.return; e !== null;) {
			if (e.tag === 3 || e.tag === 5 || e.tag === 27) return e;
			e = e.return;
		}
		return null;
	}
	function _(e) {
		var t = !1;
		for (e = e.return; e !== null && (e.tag === 4 && (t = !0), e.tag !== 3 && e.tag !== 5 && e.tag !== 27);) e = e.return;
		return t;
	}
	function v(e) {
		var t = [null, null], n = g(e);
		return n === null || y(t, e, n.child, { foundSelf: !1 }), t;
	}
	function y(e, t, n, r) {
		for (; n !== null;) {
			if (n === t) r.foundSelf = !0;
			else if (n.tag === 5 || n.tag === 27 || n.tag === 6) {
				if (r.foundSelf) return e[1] = n, !0;
				e[0] = n;
			} else if ((n.tag !== 22 || n.memoizedState === null) && y(e, t, n.child, r)) return !0;
			n = n.sibling;
		}
		return !1;
	}
	function b(e) {
		switch (e.tag) {
			case 5:
			case 27:
			case 6: return e.stateNode;
			case 3: return e.stateNode.containerInfo;
			default: throw Error(s(559));
		}
	}
	var x = null, S = null;
	function C(e, t, n) {
		return e === n || e === t && (x = e, !0);
	}
	function w(e, t, n) {
		return e === n ? (S = e, !1) : e === t && (S !== null && (x = e), !0);
	}
	function T(e) {
		if (e === null) return null;
		do
			e = e === null ? null : e.return;
		while (e && e.tag !== 5 && e.tag !== 27 && e.tag !== 3);
		return e || null;
	}
	function E(e, t, n) {
		for (var r = 0, i = e; i; i = n(i)) r++;
		i = 0;
		for (var a = t; a; a = n(a)) i++;
		for (; 0 < r - i;) e = n(e), r--;
		for (; 0 < i - r;) t = n(t), i--;
		for (; r--;) {
			if (e === t || t !== null && e === t.alternate) return e;
			e = n(e), t = n(t);
		}
		return null;
	}
	var D = Object.assign, O = Symbol.for("react.element"), k = Symbol.for("react.transitional.element"), ee = Symbol.for("react.portal"), A = Symbol.for("react.fragment"), te = Symbol.for("react.strict_mode"), j = Symbol.for("react.profiler"), M = Symbol.for("react.consumer"), ne = Symbol.for("react.context"), re = Symbol.for("react.forward_ref"), ie = Symbol.for("react.suspense"), ae = Symbol.for("react.suspense_list"), oe = Symbol.for("react.memo"), se = Symbol.for("react.lazy"), ce = Symbol.for("react.activity"), le = Symbol.for("react.legacy_hidden"), ue = Symbol.for("react.memo_cache_sentinel"), de = Symbol.for("react.view_transition"), fe = Symbol.for("react.recoverable"), pe = Symbol.iterator;
	function me(e) {
		return typeof e != "object" || !e ? null : (e = pe && e[pe] || e["@@iterator"], typeof e == "function" ? e : null);
	}
	var he = Symbol.for("react.client.reference");
	function ge(e) {
		if (e == null) return null;
		if (typeof e == "function") return e.$$typeof === he ? null : e.displayName || e.name || null;
		if (typeof e == "string") return e;
		switch (e) {
			case A: return "Fragment";
			case j: return "Profiler";
			case te: return "StrictMode";
			case ie: return "Suspense";
			case ae: return "SuspenseList";
			case ce: return "Activity";
			case de: return "ViewTransition";
		}
		if (typeof e == "object") switch (e.$$typeof) {
			case ee: return "Portal";
			case ne: return e.displayName || "Context";
			case M: return (e._context.displayName || "Context") + ".Consumer";
			case re:
				var t = e.render;
				return e = e.displayName, e ||= (e = t.displayName || t.name || "", e === "" ? "ForwardRef" : "ForwardRef(" + e + ")");
			case oe: return t = e.displayName || null, t === null ? ge(e.type) || "Memo" : t;
			case se:
				t = e._payload, e = e._init;
				try {
					return ge(e(t));
				} catch {}
		}
		return null;
	}
	var _e = Array.isArray, N = r.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, P = a.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, ve = {
		pending: !1,
		data: null,
		method: null,
		action: null
	}, ye = [], be = -1;
	function xe(e) {
		return { current: e };
	}
	function Se(e) {
		0 > be || (e.current = ye[be], ye[be] = null, be--);
	}
	function F(e, t) {
		be++, ye[be] = e.current, e.current = t;
	}
	var Ce = xe(null), we = xe(null), Te = xe(null), Ee = xe(null);
	function De(e, t) {
		switch (F(Te, t), F(we, e), F(Ce, null), t.nodeType) {
			case 9:
			case 11:
				e = (e = t.documentElement) && (e = e.namespaceURI) ? up(e) : 0;
				break;
			default: if (e = t.tagName, t = t.namespaceURI) t = up(t), e = dp(t, e);
			else switch (e) {
				case "svg":
					e = 1;
					break;
				case "math":
					e = 2;
					break;
				default: e = 0;
			}
		}
		Se(Ce), F(Ce, e);
	}
	function Oe() {
		Se(Ce), Se(we), Se(Te);
	}
	function ke(e) {
		var t = e.memoizedState;
		t !== null && (sh._currentValue = t.memoizedState, F(Ee, e)), t = Ce.current;
		var n = dp(t, e.type);
		t !== n && (F(we, e), F(Ce, n));
	}
	function Ae(e) {
		we.current === e && (Se(Ce), Se(we)), Ee.current === e && (Se(Ee), sh._currentValue = ve);
	}
	var je, Me;
	function Ne(e) {
		if (je === void 0) try {
			throw Error();
		} catch (e) {
			var t = e.stack.trim().match(/\n( *(at )?)/);
			je = t && t[1] || "", Me = -1 < e.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < e.stack.indexOf("@") ? "@unknown:0:0" : "";
		}
		return "\n" + je + e + Me;
	}
	var Pe = !1;
	function Fe(e, t) {
		if (!e || Pe) return "";
		Pe = !0;
		var n = Error.prepareStackTrace;
		Error.prepareStackTrace = void 0;
		try {
			var r = { DetermineComponentFrameRoot: function() {
				try {
					if (t) {
						var n = function() {
							throw Error();
						};
						if (Object.defineProperty(n.prototype, "props", { set: function() {
							throw Error();
						} }), typeof Reflect == "object" && Reflect.construct) {
							try {
								Reflect.construct(n, []);
							} catch (e) {
								var r = e;
							}
							Reflect.construct(e, [], n);
						} else {
							try {
								n.call();
							} catch (e) {
								r = e;
							}
							n = !1;
							try {
								var i = Object.getOwnPropertyDescriptor(e.prototype, "props");
								Object.defineProperty(e.prototype, "props", {
									configurable: !0,
									set: function() {
										throw Error();
									}
								}), n = !0, new e();
							} finally {
								n && (i === void 0 ? delete e.prototype.props : Object.defineProperty(e.prototype, "props", i));
							}
						}
					} else {
						try {
							throw Error();
						} catch (e) {
							r = e;
						}
						(n = e()) && typeof n.catch == "function" && n.catch(function() {});
					}
				} catch (e) {
					if (e && r && typeof e.stack == "string") return [e.stack, r.stack];
				}
				return [null, null];
			} };
			r.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
			var i = Object.getOwnPropertyDescriptor(r.DetermineComponentFrameRoot, "name");
			i && i.configurable && Object.defineProperty(r.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
			var a = r.DetermineComponentFrameRoot(), o = a[0], s = a[1];
			if (o && s) {
				var c = o.split("\n"), l = s.split("\n");
				for (i = r = 0; r < c.length && !c[r].includes("DetermineComponentFrameRoot");) r++;
				for (; i < l.length && !l[i].includes("DetermineComponentFrameRoot");) i++;
				if (r === c.length || i === l.length) for (r = c.length - 1, i = l.length - 1; 1 <= r && 0 <= i && c[r] !== l[i];) i--;
				for (; 1 <= r && 0 <= i; r--, i--) if (c[r] !== l[i]) {
					if (r !== 1 || i !== 1) do
						if (r--, i--, 0 > i || c[r] !== l[i]) {
							var u = "\n" + c[r].replace(" at new ", " at ");
							return e.displayName && u.includes("<anonymous>") && (u = u.replace("<anonymous>", e.displayName)), u;
						}
					while (1 <= r && 0 <= i);
					break;
				}
			}
		} finally {
			Pe = !1, Error.prepareStackTrace = n;
		}
		return (n = e ? e.displayName || e.name : "") ? Ne(n) : "";
	}
	function Ie(e, t) {
		switch (e.tag) {
			case 26:
			case 27:
			case 5: return Ne(e.type);
			case 16: return Ne("Lazy");
			case 13: return e.child !== t && t !== null ? Ne("Suspense Fallback") : Ne("Suspense");
			case 19: return Ne("SuspenseList");
			case 0:
			case 15: return Fe(e.type, !1);
			case 11: return Fe(e.type.render, !1);
			case 1: return Fe(e.type, !0);
			case 31: return Ne("Activity");
			case 30: return Ne("ViewTransition");
			default: return "";
		}
	}
	function Le(e) {
		try {
			var t = "", n = null;
			do
				t += Ie(e, n), n = e, e = e.return;
			while (e);
			return t;
		} catch (e) {
			return "\nError generating stack: " + e.message + "\n" + e.stack;
		}
	}
	var Re = Object.prototype.hasOwnProperty, ze = t.unstable_scheduleCallback, Be = t.unstable_cancelCallback, Ve = t.unstable_shouldYield, He = t.unstable_requestPaint, Ue = t.unstable_now, We = t.unstable_getCurrentPriorityLevel, Ge = t.unstable_ImmediatePriority, Ke = t.unstable_UserBlockingPriority, qe = t.unstable_NormalPriority, Je = t.unstable_LowPriority, Ye = t.unstable_IdlePriority, Xe = t.log, Ze = t.unstable_setDisableYieldValue, Qe = null, $e = null;
	function et(e) {
		if (typeof Xe == "function" && Ze(e), $e && typeof $e.setStrictMode == "function") try {
			$e.setStrictMode(Qe, e);
		} catch {}
	}
	var tt = Math.clz32 ? Math.clz32 : it, nt = Math.log, rt = Math.LN2;
	function it(e) {
		return e >>>= 0, e === 0 ? 32 : 31 - (nt(e) / rt | 0) | 0;
	}
	var at = 256, ot = 262144, st = 4194304;
	function ct(e) {
		var t = e & 42;
		if (t !== 0) return t;
		switch (e & -e) {
			case 1: return 1;
			case 2: return 2;
			case 4: return 4;
			case 8: return 8;
			case 16: return 16;
			case 32: return 32;
			case 64: return 64;
			case 128: return 128;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072: return e & -e;
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return e & 3932160;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return e & 62914560;
			case 67108864: return 67108864;
			case 0x8000000: return 0x8000000;
			case 268435456: return 268435456;
			case 536870912: return 536870912;
			case 0x40000000: return 0;
			default: return e;
		}
	}
	function lt(e, t, n) {
		var r = e.pendingLanes;
		if (r === 0) return 0;
		var i = 0, a = e.suspendedLanes, o = e.pingedLanes;
		e = e.warmLanes;
		var s = r & 0x7ffffff;
		return s === 0 ? (s = r & ~a, s === 0 ? o === 0 ? n || (n = r & ~e, n !== 0 && (i = ct(n))) : i = ct(o) : i = ct(s)) : (r = s & ~a, r === 0 ? (o &= s, o === 0 ? n || (n = s & ~e, n !== 0 && (i = ct(n))) : i = ct(o)) : i = ct(r)), i === 0 ? 0 : t !== 0 && t !== i && (t & a) === 0 && (a = i & -i, n = t & -t, a >= n || a === 32 && n & 4194048) ? t : i;
	}
	function ut(e, t) {
		return (e.pendingLanes & ~(e.suspendedLanes & ~e.pingedLanes) & t) === 0;
	}
	function dt(e, t) {
		t & 8 && (t |= t & 32);
		var n = e.entangledLanes;
		if (n !== 0) for (e = e.entanglements, n &= t; 0 < n;) {
			var r = 31 - tt(n), i = 1 << r;
			t |= e[r], n &= ~i;
		}
		return t;
	}
	function ft(e, t) {
		switch (e) {
			case 1:
			case 2:
			case 4:
			case 8:
			case 64: return t + 250;
			case 16:
			case 32:
			case 128:
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return t + 5e3;
			default: return -1;
		}
	}
	function pt() {
		var e = st;
		return st <<= 1, !(st & 62914560) && (st = 4194304), e;
	}
	function mt(e) {
		for (var t = [], n = 0; 31 > n; n++) t.push(e);
		return t;
	}
	function ht(e, t) {
		e.pendingLanes |= t, t !== 268435456 && (e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0);
	}
	function gt(e, t, n, r, i, a) {
		var o = e.pendingLanes;
		e.pendingLanes = n, e.suspendedLanes = 0, e.pingedLanes = 0, e.warmLanes = 0, e.expiredLanes &= n, e.entangledLanes &= n, e.errorRecoveryDisabledLanes &= n, e.shellSuspendCounter = 0;
		var s = e.entanglements, c = e.expirationTimes, l = e.hiddenUpdates;
		for (n = o & ~n; 0 < n;) {
			var u = 31 - tt(n), d = 1 << u;
			s[u] = 0, c[u] = -1;
			var f = l[u];
			if (f !== null) for (l[u] = null, u = 0; u < f.length; u++) {
				var p = f[u];
				p !== null && (p.lane &= -536870913);
			}
			n &= ~d;
		}
		r !== 0 && _t(e, r, 0), a !== 0 && i === 0 && e.tag !== 0 && (e.suspendedLanes |= a & ~(o & ~t));
	}
	function _t(e, t, n) {
		e.pendingLanes |= t, e.suspendedLanes &= ~t;
		var r = 31 - tt(t);
		e.entangledLanes |= t, e.entanglements[r] = e.entanglements[r] | 0x40000000 | n & 261930;
	}
	function vt(e, t) {
		var n = e.entangledLanes |= t;
		for (e = e.entanglements; n;) {
			var r = 31 - tt(n), i = 1 << r;
			i & t | e[r] & t && (e[r] |= t), n &= ~i;
		}
	}
	function yt(e, t) {
		var n = t & -t;
		return n = n & 42 ? 1 : bt(n), (n & (e.suspendedLanes | t)) === 0 ? n : 0;
	}
	function bt(e) {
		switch (e) {
			case 2:
				e = 1;
				break;
			case 8:
				e = 4;
				break;
			case 32:
				e = 16;
				break;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152:
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432:
				e = 128;
				break;
			case 268435456:
				e = 0x8000000;
				break;
			default: e = 0;
		}
		return e;
	}
	function xt(e) {
		return e &= -e, 2 < e ? 8 < e ? e & 0x7ffffff ? 32 : 268435456 : 8 : 2;
	}
	function St() {
		var e = P.p;
		return e === 0 ? (e = window.event, e === void 0 ? 32 : Ch(e.type)) : e;
	}
	function Ct(e, t) {
		var n = P.p;
		try {
			return P.p = e, t();
		} finally {
			P.p = n;
		}
	}
	var wt = Math.random().toString(36).slice(2), Tt = "__reactFiber$" + wt, Et = "__reactProps$" + wt, Dt = "__reactContainer$" + wt, Ot = "__reactEvents$" + wt, kt = "__reactListeners$" + wt, At = "__reactHandles$" + wt, jt = "__reactResources$" + wt, Mt = "__reactMarker$" + wt, Nt = "__reactLoad$" + wt;
	function Pt(e) {
		delete e[Tt], delete e[Et], delete e[kt], delete e[At];
	}
	function Ft(e) {
		var t;
		if (t = e[Tt]) return t;
		for (var n = e.parentNode; n;) {
			if (t = n[Dt] || n[Tt]) {
				if (n = t.alternate, t.child !== null || n !== null && n.child !== null) for (e = fm(e); e !== null;) {
					if (n = e[Tt]) return n;
					e = fm(e);
				}
				return t;
			}
			e = n, n = e.parentNode;
		}
		return null;
	}
	function It(e) {
		if (e = e[Tt] || e[Dt]) {
			var t = e.tag;
			if (t === 5 || t === 6 || t === 13 || t === 31 || t === 26 || t === 27 || t === 3) return e;
		}
		return null;
	}
	function Lt(e) {
		var t = e.tag;
		if (t === 5 || t === 26 || t === 27 || t === 6) return e.stateNode;
		throw Error(s(33));
	}
	function Rt(e) {
		var t = e[jt];
		return t ||= e[jt] = {
			hoistableStyles: /* @__PURE__ */ new Map(),
			hoistableScripts: /* @__PURE__ */ new Map()
		};
	}
	function zt(e) {
		e[Mt] = !0;
	}
	function Bt(e) {
		e[Nt] = void 0;
	}
	var Vt = /* @__PURE__ */ new Set(), Ht = {};
	function Ut(e, t) {
		Wt(e, t), Wt(e + "Capture", t);
	}
	function Wt(e, t) {
		for (Ht[e] = t, e = 0; e < t.length; e++) Vt.add(t[e]);
	}
	var Gt = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"), Kt = {}, qt = {};
	function Jt(e) {
		return Re.call(qt, e) ? !0 : Re.call(Kt, e) ? !1 : Gt.test(e) ? qt[e] = !0 : (Kt[e] = !0, !1);
	}
	var I = !1;
	function Yt() {
		var e = I;
		return I = !1, e;
	}
	function Xt(e, t, n) {
		if (Jt(t)) {
			if (n === null) e.removeAttribute(t);
			else {
				switch (typeof n) {
					case "undefined":
					case "function":
					case "symbol":
						e.removeAttribute(t);
						return;
					case "boolean":
						var r = t.toLowerCase().slice(0, 5);
						if (r !== "data-" && r !== "aria-") {
							e.removeAttribute(t);
							return;
						}
				}
				e.setAttribute(t, n);
			}
		}
	}
	function Zt(e, t, n) {
		if (n === null) e.removeAttribute(t);
		else {
			switch (typeof n) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(t);
					return;
			}
			e.setAttribute(t, n);
		}
	}
	function Qt(e, t, n, r) {
		if (r === null) e.removeAttribute(n);
		else {
			switch (typeof r) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					e.removeAttribute(n);
					return;
			}
			e.setAttributeNS(t, n, r);
		}
	}
	function $t(e) {
		switch (typeof e) {
			case "bigint":
			case "boolean":
			case "number":
			case "string":
			case "undefined":
			case "object": return e;
			default: return "";
		}
	}
	function en(e) {
		var t = e.type;
		return (e = e.nodeName) && e.toLowerCase() === "input" && (t === "checkbox" || t === "radio");
	}
	function tn(e, t, n) {
		var r = Object.getOwnPropertyDescriptor(e.constructor.prototype, t);
		if (!e.hasOwnProperty(t) && r !== void 0 && typeof r.get == "function" && typeof r.set == "function") {
			var i = r.get, a = r.set;
			return Object.defineProperty(e, t, {
				configurable: !0,
				get: function() {
					return i.call(this);
				},
				set: function(e) {
					n = "" + e, a.call(this, e);
				}
			}), Object.defineProperty(e, t, { enumerable: r.enumerable }), {
				getValue: function() {
					return n;
				},
				setValue: function(e) {
					n = "" + e;
				},
				stopTracking: function() {
					e._valueTracker = null, delete e[t];
				}
			};
		}
	}
	function nn(e) {
		if (!e._valueTracker) {
			var t = en(e) ? "checked" : "value";
			e._valueTracker = tn(e, t, "" + e[t]);
		}
	}
	function rn(e) {
		if (!e) return !1;
		var t = e._valueTracker;
		if (!t) return !0;
		var n = t.getValue(), r = "";
		return e && (r = en(e) ? e.checked ? "true" : "false" : e.value), e = r, e !== n && (t.setValue(e), !0);
	}
	var an = /[\n"\\]/g;
	function on(e) {
		return e.replace(an, function(e) {
			return "\\" + e.charCodeAt(0).toString(16) + " ";
		});
	}
	function sn(e, t, n, r, i, a, o, s) {
		e.name = "", o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" ? e.type = o : e.removeAttribute("type"), t == null ? o !== "submit" && o !== "reset" || e.removeAttribute("value") : o === "number" ? (t === 0 && e.value === "" || e.value != t) && (e.value = "" + $t(t)) : e.value !== "" + $t(t) && (e.value = "" + $t(t)), t == null ? n == null ? r != null && e.removeAttribute("value") : ln(e, $t(n)) : o === "number" && e.value == t ? ln(e, $t(e.value)) : ln(e, $t(t)), i == null && a != null && (e.defaultChecked = !!a), i != null && (e.checked = i && typeof i != "function" && typeof i != "symbol"), s != null && typeof s != "function" && typeof s != "symbol" && typeof s != "boolean" ? e.name = "" + $t(s) : e.removeAttribute("name");
	}
	function cn(e, t, n, r, i, a, o, s) {
		if (a != null && typeof a != "function" && typeof a != "symbol" && typeof a != "boolean" && (e.type = a), t != null || n != null) {
			if (!(a !== "submit" && a !== "reset" || t != null)) {
				nn(e);
				return;
			}
			n = n == null ? "" : "" + $t(n), t = t == null ? n : "" + $t(t), s || t === e.value || (e.value = t), e.defaultValue = t;
		}
		r ??= i, r = typeof r != "function" && typeof r != "symbol" && !!r, e.checked = s ? e.checked : !!r, e.defaultChecked = !!r, o != null && typeof o != "function" && typeof o != "symbol" && typeof o != "boolean" && (e.name = o), nn(e);
	}
	function ln(e, t) {
		e.defaultValue !== "" + t && (e.defaultValue = "" + t);
	}
	function un(e, t, n, r) {
		if (e = e.options, t) {
			t = {};
			for (var i = 0; i < n.length; i++) t["$" + n[i]] = !0;
			for (n = 0; n < e.length; n++) i = t.hasOwnProperty("$" + e[n].value), e[n].selected !== i && (e[n].selected = i), i && r && (e[n].defaultSelected = !0);
		} else {
			for (n = "" + $t(n), t = null, i = 0; i < e.length; i++) {
				if (e[i].value === n) {
					e[i].selected = !0, r && (e[i].defaultSelected = !0);
					return;
				}
				t !== null || e[i].disabled || (t = e[i]);
			}
			t !== null && (t.selected = !0);
		}
	}
	function dn(e, t, n) {
		t != null && (t = "" + $t(t), t !== e.value && (e.value = t), n == null) ? e.defaultValue !== t && (e.defaultValue = t) : e.defaultValue = n == null ? "" : "" + $t(n);
	}
	function fn(e, t, n, r) {
		if (t == null) {
			if (r != null) {
				if (n != null) throw Error(s(92));
				if (_e(r)) {
					if (1 < r.length) throw Error(s(93));
					r = r[0];
				}
				n = r;
			}
			n ??= "", t = n;
		}
		n = $t(t), e.defaultValue = n, r = e.textContent, r === n && r !== "" && r !== null && (e.value = r), nn(e);
	}
	function pn(e, t) {
		if (t) {
			var n = e.firstChild;
			if (n && n === e.lastChild && n.nodeType === 3) {
				n.nodeValue = t;
				return;
			}
		}
		e.textContent = t;
	}
	var mn = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
	function hn(e, t, n) {
		var r = t.indexOf("--") === 0;
		n == null || typeof n == "boolean" || n === "" ? r ? e.setProperty(t, "") : t === "float" ? e.cssFloat = "" : e[t] = "" : r ? e.setProperty(t, n) : typeof n != "number" || n === 0 || mn.has(t) ? t === "float" ? e.cssFloat = n : e[t] = ("" + n).trim() : e[t] = n + "px";
	}
	function gn(e, t, n) {
		if (t != null && typeof t != "object") throw Error(s(62));
		if (e = e.style, n != null) {
			for (var r in n) !n.hasOwnProperty(r) || t != null && t.hasOwnProperty(r) || (r.indexOf("--") === 0 ? e.setProperty(r, "") : r === "float" ? e.cssFloat = "" : e[r] = "", I = !0);
			for (var i in t) r = t[i], t.hasOwnProperty(i) && n[i] !== r && (hn(e, i, r), I = !0);
		} else for (var a in t) t.hasOwnProperty(a) && hn(e, a, t[a]);
	}
	function _n(e) {
		if (e.indexOf("-") === -1) return !1;
		switch (e) {
			case "annotation-xml":
			case "color-profile":
			case "font-face":
			case "font-face-src":
			case "font-face-uri":
			case "font-face-format":
			case "font-face-name":
			case "missing-glyph": return !1;
			default: return !0;
		}
	}
	var vn = /* @__PURE__ */ new Map([
		["acceptCharset", "accept-charset"],
		["htmlFor", "for"],
		["httpEquiv", "http-equiv"],
		["crossOrigin", "crossorigin"],
		["accentHeight", "accent-height"],
		["alignmentBaseline", "alignment-baseline"],
		["arabicForm", "arabic-form"],
		["baselineShift", "baseline-shift"],
		["capHeight", "cap-height"],
		["clipPath", "clip-path"],
		["clipRule", "clip-rule"],
		["colorInterpolation", "color-interpolation"],
		["colorInterpolationFilters", "color-interpolation-filters"],
		["colorProfile", "color-profile"],
		["colorRendering", "color-rendering"],
		["dominantBaseline", "dominant-baseline"],
		["enableBackground", "enable-background"],
		["fillOpacity", "fill-opacity"],
		["fillRule", "fill-rule"],
		["floodColor", "flood-color"],
		["floodOpacity", "flood-opacity"],
		["fontFamily", "font-family"],
		["fontSize", "font-size"],
		["fontSizeAdjust", "font-size-adjust"],
		["fontStretch", "font-stretch"],
		["fontStyle", "font-style"],
		["fontVariant", "font-variant"],
		["fontWeight", "font-weight"],
		["glyphName", "glyph-name"],
		["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
		["glyphOrientationVertical", "glyph-orientation-vertical"],
		["horizAdvX", "horiz-adv-x"],
		["horizOriginX", "horiz-origin-x"],
		["imageRendering", "image-rendering"],
		["letterSpacing", "letter-spacing"],
		["lightingColor", "lighting-color"],
		["markerEnd", "marker-end"],
		["markerMid", "marker-mid"],
		["markerStart", "marker-start"],
		["maskType", "mask-type"],
		["overlinePosition", "overline-position"],
		["overlineThickness", "overline-thickness"],
		["paintOrder", "paint-order"],
		["panose-1", "panose-1"],
		["pointerEvents", "pointer-events"],
		["renderingIntent", "rendering-intent"],
		["shapeRendering", "shape-rendering"],
		["stopColor", "stop-color"],
		["stopOpacity", "stop-opacity"],
		["strikethroughPosition", "strikethrough-position"],
		["strikethroughThickness", "strikethrough-thickness"],
		["strokeDasharray", "stroke-dasharray"],
		["strokeDashoffset", "stroke-dashoffset"],
		["strokeLinecap", "stroke-linecap"],
		["strokeLinejoin", "stroke-linejoin"],
		["strokeMiterlimit", "stroke-miterlimit"],
		["strokeOpacity", "stroke-opacity"],
		["strokeWidth", "stroke-width"],
		["textAnchor", "text-anchor"],
		["textDecoration", "text-decoration"],
		["textRendering", "text-rendering"],
		["transformOrigin", "transform-origin"],
		["underlinePosition", "underline-position"],
		["underlineThickness", "underline-thickness"],
		["unicodeBidi", "unicode-bidi"],
		["unicodeRange", "unicode-range"],
		["unitsPerEm", "units-per-em"],
		["vAlphabetic", "v-alphabetic"],
		["vHanging", "v-hanging"],
		["vIdeographic", "v-ideographic"],
		["vMathematical", "v-mathematical"],
		["vectorEffect", "vector-effect"],
		["vertAdvY", "vert-adv-y"],
		["vertOriginX", "vert-origin-x"],
		["vertOriginY", "vert-origin-y"],
		["wordSpacing", "word-spacing"],
		["writingMode", "writing-mode"],
		["xmlnsXlink", "xmlns:xlink"],
		["xHeight", "x-height"]
	]), yn = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
	function bn(e) {
		return yn.test("" + e) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : e;
	}
	function xn() {}
	var Sn = null;
	function Cn(e) {
		return e = e.target || e.srcElement || window, e.correspondingUseElement && (e = e.correspondingUseElement), e.nodeType === 3 ? e.parentNode : e;
	}
	var wn = null, Tn = null;
	function En(e) {
		var t = It(e);
		if (t && (e = t.stateNode)) {
			var n = e[Et] || null;
			switch (e = t.stateNode, t.type) {
				case "input":
					if (sn(e, n.value, n.defaultValue, n.defaultValue, n.checked, n.defaultChecked, n.type, n.name), t = n.name, n.type === "radio" && t != null) {
						for (n = e; n.parentNode;) n = n.parentNode;
						for (n = n.querySelectorAll("input[name=\"" + on("" + t) + "\"][type=\"radio\"]"), t = 0; t < n.length; t++) {
							var r = n[t];
							if (r !== e && r.form === e.form) {
								var i = r[Et] || null;
								if (!i) throw Error(s(90));
								sn(r, i.value, i.defaultValue, i.defaultValue, i.checked, i.defaultChecked, i.type, i.name);
							}
						}
						for (t = 0; t < n.length; t++) r = n[t], r.form === e.form && rn(r);
					}
					break;
				case "textarea":
					dn(e, n.value, n.defaultValue);
					break;
				case "select": t = n.value, t != null && un(e, !!n.multiple, t, !1);
			}
		}
	}
	var Dn = !1;
	function On(e, t, n) {
		if (Dn) return e(t, n);
		Dn = !0;
		try {
			return e(t);
		} finally {
			if (Dn = !1, (wn !== null || Tn !== null) && (zd(), wn && (t = wn, e = Tn, Tn = wn = null, En(t), e))) for (t = 0; t < e.length; t++) En(e[t]);
		}
	}
	function kn(e, t) {
		var n = e.stateNode;
		if (n === null) return null;
		var r = n[Et] || null;
		if (r === null) return null;
		switch (n = r[t], t) {
			case "onClick":
			case "onClickCapture":
			case "onDoubleClick":
			case "onDoubleClickCapture":
			case "onMouseDown":
			case "onMouseDownCapture":
			case "onMouseMove":
			case "onMouseMoveCapture":
			case "onMouseUp":
			case "onMouseUpCapture":
			case "onMouseEnter":
				(r = !r.disabled) || (e = e.type, r = e !== "button" && e !== "input" && e !== "select" && e !== "textarea"), e = !r;
				break;
			default: e = !1;
		}
		if (e) return null;
		if (n && typeof n != "function") throw Error(s(231, t, typeof n));
		return n;
	}
	var An = typeof window < "u" && window.document !== void 0 && window.document.createElement !== void 0, jn = !1;
	if (An) try {
		var Mn = {};
		Object.defineProperty(Mn, "passive", { get: function() {
			jn = !0;
		} }), window.addEventListener("test", Mn, Mn), window.removeEventListener("test", Mn, Mn);
	} catch {
		jn = !1;
	}
	var Nn = null, Pn = null, Fn = null;
	function In() {
		if (Fn) return Fn;
		var e, t = Pn, n = t.length, r, i = "value" in Nn ? Nn.value : Nn.textContent, a = i.length;
		for (e = 0; e < n && t[e] === i[e]; e++);
		var o = n - e;
		for (r = 1; r <= o && t[n - r] === i[a - r]; r++);
		return Fn = i.slice(e, 1 < r ? 1 - r : void 0);
	}
	function Ln(e) {
		var t = e.keyCode;
		return "charCode" in e ? (e = e.charCode, e === 0 && t === 13 && (e = 13)) : e = t, e === 10 && (e = 13), 32 <= e || e === 13 ? e : 0;
	}
	function Rn() {
		return !0;
	}
	function zn() {
		return !1;
	}
	function Bn(e) {
		function t(t, n, r, i, a) {
			for (var o in this._reactName = t, this._targetInst = r, this.type = n, this.nativeEvent = i, this.target = a, this.currentTarget = null, e) e.hasOwnProperty(o) && (t = e[o], this[o] = t ? t(i) : i[o]);
			return this.isDefaultPrevented = (i.defaultPrevented == null ? !1 === i.returnValue : i.defaultPrevented) ? Rn : zn, this.isPropagationStopped = zn, this;
		}
		return D(t.prototype, {
			preventDefault: function() {
				this.defaultPrevented = !0;
				var e = this.nativeEvent;
				e && (e.preventDefault ? e.preventDefault() : typeof e.returnValue != "unknown" && (e.returnValue = !1), this.isDefaultPrevented = Rn);
			},
			stopPropagation: function() {
				var e = this.nativeEvent;
				e && (e.stopPropagation ? e.stopPropagation() : typeof e.cancelBubble != "unknown" && (e.cancelBubble = !0), this.isPropagationStopped = Rn);
			},
			persist: function() {},
			isPersistent: Rn
		}), t;
	}
	var Vn = {
		eventPhase: 0,
		bubbles: 0,
		cancelable: 0,
		timeStamp: function(e) {
			return e.timeStamp || Date.now();
		},
		defaultPrevented: 0,
		isTrusted: 0
	}, Hn = Bn(Vn), Un = D({}, Vn, {
		view: 0,
		detail: 0
	}), Wn = Bn(Un), Gn, Kn, qn, Jn = D({}, Un, {
		screenX: 0,
		screenY: 0,
		clientX: 0,
		clientY: 0,
		pageX: 0,
		pageY: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		getModifierState: ar,
		button: 0,
		buttons: 0,
		relatedTarget: function(e) {
			return e.relatedTarget === void 0 ? e.fromElement === e.srcElement ? e.toElement : e.fromElement : e.relatedTarget;
		},
		movementX: function(e) {
			return "movementX" in e ? e.movementX : (e !== qn && (qn && e.type === "mousemove" ? (Gn = e.screenX - qn.screenX, Kn = e.screenY - qn.screenY) : Kn = Gn = 0, qn = e), Gn);
		},
		movementY: function(e) {
			return "movementY" in e ? e.movementY : Kn;
		}
	}), Yn = Bn(Jn), Xn = Bn(D({}, Jn, { dataTransfer: 0 })), Zn = Bn(D({}, Un, { relatedTarget: 0 })), Qn = Bn(D({}, Vn, {
		animationName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), $n = Bn(D({}, Vn, { clipboardData: function(e) {
		return "clipboardData" in e ? e.clipboardData : window.clipboardData;
	} })), er = Bn(D({}, Vn, { data: 0 })), tr = {
		Esc: "Escape",
		Spacebar: " ",
		Left: "ArrowLeft",
		Up: "ArrowUp",
		Right: "ArrowRight",
		Down: "ArrowDown",
		Del: "Delete",
		Win: "OS",
		Menu: "ContextMenu",
		Apps: "ContextMenu",
		Scroll: "ScrollLock",
		MozPrintableKey: "Unidentified"
	}, nr = {
		8: "Backspace",
		9: "Tab",
		12: "Clear",
		13: "Enter",
		16: "Shift",
		17: "Control",
		18: "Alt",
		19: "Pause",
		20: "CapsLock",
		27: "Escape",
		32: " ",
		33: "PageUp",
		34: "PageDown",
		35: "End",
		36: "Home",
		37: "ArrowLeft",
		38: "ArrowUp",
		39: "ArrowRight",
		40: "ArrowDown",
		45: "Insert",
		46: "Delete",
		112: "F1",
		113: "F2",
		114: "F3",
		115: "F4",
		116: "F5",
		117: "F6",
		118: "F7",
		119: "F8",
		120: "F9",
		121: "F10",
		122: "F11",
		123: "F12",
		144: "NumLock",
		145: "ScrollLock",
		224: "Meta"
	}, rr = {
		Alt: "altKey",
		Control: "ctrlKey",
		Meta: "metaKey",
		Shift: "shiftKey"
	};
	function ir(e) {
		var t = this.nativeEvent;
		return t.getModifierState ? t.getModifierState(e) : (e = rr[e]) ? !!t[e] : !1;
	}
	function ar() {
		return ir;
	}
	var or = Bn(D({}, Un, {
		key: function(e) {
			if (e.key) {
				var t = tr[e.key] || e.key;
				if (t !== "Unidentified") return t;
			}
			return e.type === "keypress" ? (e = Ln(e), e === 13 ? "Enter" : String.fromCharCode(e)) : e.type === "keydown" || e.type === "keyup" ? nr[e.keyCode] || "Unidentified" : "";
		},
		code: 0,
		location: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		repeat: 0,
		locale: 0,
		getModifierState: ar,
		charCode: function(e) {
			return e.type === "keypress" ? Ln(e) : 0;
		},
		keyCode: function(e) {
			return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		},
		which: function(e) {
			return e.type === "keypress" ? Ln(e) : e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
		}
	})), sr = Bn(D({}, Jn, {
		pointerId: 0,
		width: 0,
		height: 0,
		pressure: 0,
		tangentialPressure: 0,
		tiltX: 0,
		tiltY: 0,
		twist: 0,
		pointerType: 0,
		isPrimary: 0
	})), cr = Bn(D({}, Vn, { submitter: 0 })), lr = Bn(D({}, Un, {
		touches: 0,
		targetTouches: 0,
		changedTouches: 0,
		altKey: 0,
		metaKey: 0,
		ctrlKey: 0,
		shiftKey: 0,
		getModifierState: ar
	})), ur = Bn(D({}, Vn, {
		propertyName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	})), dr = Bn(D({}, Jn, {
		deltaX: function(e) {
			return "deltaX" in e ? e.deltaX : "wheelDeltaX" in e ? -e.wheelDeltaX : 0;
		},
		deltaY: function(e) {
			return "deltaY" in e ? e.deltaY : "wheelDeltaY" in e ? -e.wheelDeltaY : "wheelDelta" in e ? -e.wheelDelta : 0;
		},
		deltaZ: 0,
		deltaMode: 0
	})), fr = Bn(D({}, Vn, {
		newState: 0,
		oldState: 0,
		source: 0
	})), pr = [
		9,
		13,
		27,
		32
	], mr = An && "CompositionEvent" in window, hr = null;
	An && "documentMode" in document && (hr = document.documentMode);
	var gr = An && "TextEvent" in window && !hr, _r = An && (!mr || hr && 8 < hr && 11 >= hr), vr = " ", yr = !1;
	function br(e, t) {
		switch (e) {
			case "keyup": return pr.indexOf(t.keyCode) !== -1;
			case "keydown": return t.keyCode !== 229;
			case "keypress":
			case "mousedown":
			case "focusout": return !0;
			default: return !1;
		}
	}
	function xr(e) {
		return e = e.detail, typeof e == "object" && "data" in e ? e.data : null;
	}
	var Sr = !1;
	function Cr(e, t) {
		switch (e) {
			case "compositionend": return xr(t);
			case "keypress": return t.which === 32 ? (yr = !0, vr) : null;
			case "textInput": return e = t.data, e === vr && yr ? null : e;
			default: return null;
		}
	}
	function wr(e, t) {
		if (Sr) return e === "compositionend" || !mr && br(e, t) ? (e = In(), Fn = Pn = Nn = null, Sr = !1, e) : null;
		switch (e) {
			case "paste": return null;
			case "keypress":
				if (!(t.ctrlKey || t.altKey || t.metaKey) || t.ctrlKey && t.altKey) {
					if (t.char && 1 < t.char.length) return t.char;
					if (t.which) return String.fromCharCode(t.which);
				}
				return null;
			case "compositionend": return _r && t.locale !== "ko" ? null : t.data;
			default: return null;
		}
	}
	var Tr = {
		color: !0,
		date: !0,
		datetime: !0,
		"datetime-local": !0,
		email: !0,
		month: !0,
		number: !0,
		password: !0,
		range: !0,
		search: !0,
		tel: !0,
		text: !0,
		time: !0,
		url: !0,
		week: !0
	};
	function Er(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t === "input" ? !!Tr[e.type] : t === "textarea";
	}
	function Dr(e, t, n, r) {
		wn ? Tn ? Tn.push(r) : Tn = [r] : wn = r, t = Jf(t, "onChange"), 0 < t.length && (n = new Hn("onChange", "change", null, n, r), e.push({
			event: n,
			listeners: t
		}));
	}
	var Or = null, kr = null;
	function Ar(e) {
		Vf(e, 0);
	}
	function jr(e) {
		if (rn(Lt(e))) return e;
	}
	function Mr(e, t) {
		if (e === "change") return t;
	}
	var Nr = !1;
	if (An) {
		var Pr;
		if (An) {
			var Fr = "oninput" in document;
			if (!Fr) {
				var Ir = document.createElement("div");
				Ir.setAttribute("oninput", "return;"), Fr = typeof Ir.oninput == "function";
			}
			Pr = Fr;
		} else Pr = !1;
		Nr = Pr && (!document.documentMode || 9 < document.documentMode);
	}
	function Lr() {
		Or && (Or.detachEvent("onpropertychange", Rr), kr = Or = null);
	}
	function Rr(e) {
		if (e.propertyName === "value" && jr(kr)) {
			var t = [];
			Dr(t, kr, e, Cn(e)), On(Ar, t);
		}
	}
	function zr(e, t, n) {
		e === "focusin" ? (Lr(), Or = t, kr = n, Or.attachEvent("onpropertychange", Rr)) : e === "focusout" && Lr();
	}
	function Br(e) {
		if (e === "selectionchange" || e === "keyup" || e === "keydown") return jr(kr);
	}
	function Vr(e, t) {
		if (e === "click") return jr(t);
	}
	function Hr(e, t) {
		if (e === "input" || e === "change") return jr(t);
	}
	function Ur(e, t) {
		return e === t && (e !== 0 || 1 / e == 1 / t) || e !== e && t !== t;
	}
	var Wr = typeof Object.is == "function" ? Object.is : Ur;
	function Gr(e, t) {
		if (Wr(e, t)) return !0;
		if (typeof e != "object" || !e || typeof t != "object" || !t) return !1;
		var n = Object.keys(e), r = Object.keys(t);
		if (n.length !== r.length) return !1;
		for (r = 0; r < n.length; r++) {
			var i = n[r];
			if (!Re.call(t, i) || !Wr(e[i], t[i])) return !1;
		}
		return !0;
	}
	function Kr(e) {
		if (e ||= typeof document < "u" ? document : void 0, e === void 0) return null;
		try {
			return e.activeElement || e.body;
		} catch {
			return e.body;
		}
	}
	function qr(e) {
		for (; e && e.firstChild;) e = e.firstChild;
		return e;
	}
	function Jr(e, t) {
		var n = qr(e);
		e = 0;
		for (var r; n;) {
			if (n.nodeType === 3) {
				if (r = e + n.textContent.length, e <= t && r >= t) return {
					node: n,
					offset: t - e
				};
				e = r;
			}
			e: {
				for (; n;) {
					if (n.nextSibling) {
						n = n.nextSibling;
						break e;
					}
					n = n.parentNode;
				}
				n = void 0;
			}
			n = qr(n);
		}
	}
	function Yr(e, t) {
		return e && t ? e === t ? !0 : e && e.nodeType === 3 ? !1 : t && t.nodeType === 3 ? Yr(e, t.parentNode) : "contains" in e ? e.contains(t) : e.compareDocumentPosition ? !!(e.compareDocumentPosition(t) & 16) : !1 : !1;
	}
	function Xr(e) {
		e = e != null && e.ownerDocument != null && e.ownerDocument.defaultView != null ? e.ownerDocument.defaultView : window;
		for (var t = Kr(e.document); t instanceof e.HTMLIFrameElement;) {
			try {
				var n = typeof t.contentWindow.location.href == "string";
			} catch {
				n = !1;
			}
			if (n) e = t.contentWindow;
			else break;
			t = Kr(e.document);
		}
		return t;
	}
	function Zr(e) {
		var t = e && e.nodeName && e.nodeName.toLowerCase();
		return t && (t === "input" && (e.type === "text" || e.type === "search" || e.type === "tel" || e.type === "url" || e.type === "password") || t === "textarea" || e.contentEditable === "true");
	}
	var Qr = An && "documentMode" in document && 11 >= document.documentMode, $r = null, ei = null, ti = null, ni = !1;
	function ri(e, t, n) {
		var r = n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
		ni || $r == null || $r !== Kr(r) || (r = $r, "selectionStart" in r && Zr(r) ? r = {
			start: r.selectionStart,
			end: r.selectionEnd
		} : (r = (r.ownerDocument && r.ownerDocument.defaultView || window).getSelection(), r = {
			anchorNode: r.anchorNode,
			anchorOffset: r.anchorOffset,
			focusNode: r.focusNode,
			focusOffset: r.focusOffset
		}), ti && Gr(ti, r) || (ti = r, r = Jf(ei, "onSelect"), 0 < r.length && (t = new Hn("onSelect", "select", null, t, n), e.push({
			event: t,
			listeners: r
		}), t.target = $r)));
	}
	function ii(e, t) {
		var n = {};
		return n[e.toLowerCase()] = t.toLowerCase(), n["Webkit" + e] = "webkit" + t, n["Moz" + e] = "moz" + t, n;
	}
	var ai = {
		animationend: ii("Animation", "AnimationEnd"),
		animationiteration: ii("Animation", "AnimationIteration"),
		animationstart: ii("Animation", "AnimationStart"),
		transitionrun: ii("Transition", "TransitionRun"),
		transitionstart: ii("Transition", "TransitionStart"),
		transitioncancel: ii("Transition", "TransitionCancel"),
		transitionend: ii("Transition", "TransitionEnd")
	}, oi = {}, si = {};
	An && (si = document.createElement("div").style, "AnimationEvent" in window || (delete ai.animationend.animation, delete ai.animationiteration.animation, delete ai.animationstart.animation), "TransitionEvent" in window || delete ai.transitionend.transition);
	function ci(e) {
		if (oi[e]) return oi[e];
		if (!ai[e]) return e;
		var t = ai[e], n;
		for (n in t) if (t.hasOwnProperty(n) && n in si) return oi[e] = t[n];
		return e;
	}
	var li = ci("animationend"), ui = ci("animationiteration"), di = ci("animationstart"), fi = ci("transitionrun"), pi = ci("transitionstart"), mi = ci("transitioncancel"), hi = ci("transitionend"), gi = /* @__PURE__ */ new Map(), _i = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
	_i.push("scrollEnd");
	function vi(e, t) {
		gi.set(e, t), Ut(t, [e]);
	}
	var yi = 0;
	function bi(e, t) {
		if (e.name != null && e.name !== "auto") return e.name;
		if (t.autoName !== null) return t.autoName;
		e = bd.identifierPrefix;
		var n = yi++;
		return e = "_" + e + "t_" + n.toString(32) + "_", t.autoName = e;
	}
	function xi(e) {
		if (e == null || typeof e == "string") return e;
		var t = null, n = Od;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = e[n[r]];
			if (i != null) {
				if (i === "none") return "none";
				t = t == null ? i : t + (" " + i);
			}
		}
		return t ?? e.default;
	}
	function Si(e, t) {
		return e = xi(e), t = xi(t), t == null ? e === "auto" ? null : e : t === "auto" ? null : t;
	}
	var Ci = typeof reportError == "function" ? reportError : function(e) {
		if (typeof window == "object" && typeof window.ErrorEvent == "function") {
			var t = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: typeof e == "object" && e && typeof e.message == "string" ? String(e.message) : String(e),
				error: e
			});
			if (!window.dispatchEvent(t)) return;
		} else if (typeof process == "object" && typeof process.emit == "function") {
			process.emit("uncaughtException", e);
			return;
		}
		console.error(e);
	}, wi = [], Ti = 0, Ei = 0;
	function Di() {
		for (var e = Ti, t = Ei = Ti = 0; t < e;) {
			var n = wi[t];
			wi[t++] = null;
			var r = wi[t];
			wi[t++] = null;
			var i = wi[t];
			wi[t++] = null;
			var a = wi[t];
			if (wi[t++] = null, r !== null && i !== null) {
				var o = r.pending;
				o === null ? i.next = i : (i.next = o.next, o.next = i), r.pending = i;
			}
			a !== 0 && ji(n, i, a);
		}
	}
	function Oi(e, t, n, r) {
		wi[Ti++] = e, wi[Ti++] = t, wi[Ti++] = n, wi[Ti++] = r, Ei |= r, e.lanes |= r, e = e.alternate, e !== null && (e.lanes |= r);
	}
	function ki(e, t, n, r) {
		return Oi(e, t, n, r), Mi(e);
	}
	function Ai(e, t) {
		return Oi(e, null, null, t), Mi(e);
	}
	function ji(e, t, n) {
		e.lanes |= n;
		var r = e.alternate;
		r !== null && (r.lanes |= n);
		for (var i = !1, a = e.return; a !== null;) a.childLanes |= n, r = a.alternate, r !== null && (r.childLanes |= n), a.tag === 22 && (e = a.stateNode, e === null || e._visibility & 1 || (i = !0)), e = a, a = a.return;
		return e.tag === 3 ? (a = e.stateNode, i && t !== null && (i = 31 - tt(n), e = a.hiddenUpdates, r = e[i], r === null ? e[i] = [t] : r.push(t), t.lane = n | 536870912), a) : null;
	}
	function Mi(e) {
		if (50 < kd) throw kd = 0, Ad = null, Error(s(185));
		for (var t = e.return; t !== null;) e = t, t = e.return;
		return e.tag === 3 ? e.stateNode : null;
	}
	var Ni = {};
	function Pi(e, t, n, r) {
		this.tag = e, this.key = n, this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null, this.index = 0, this.refCleanup = this.ref = null, this.pendingProps = t, this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null, this.mode = r, this.subtreeFlags = this.flags = 0, this.deletions = null, this.childLanes = this.lanes = 0, this.alternate = null;
	}
	function Fi(e, t, n, r) {
		return new Pi(e, t, n, r);
	}
	function Ii(e) {
		return e = e.prototype, !(!e || !e.isReactComponent);
	}
	function Li(e, t) {
		var n = e.alternate;
		return n === null ? (n = Fi(e.tag, t, e.key, e.mode), n.elementType = e.elementType, n.type = e.type, n.stateNode = e.stateNode, n.alternate = e, e.alternate = n) : (n.pendingProps = t, n.type = e.type, n.flags = 0, n.subtreeFlags = 0, n.deletions = null), n.flags = e.flags & 0x47f00000, n.childLanes = e.childLanes, n.lanes = e.lanes, n.child = e.child, n.memoizedProps = e.memoizedProps, n.memoizedState = e.memoizedState, n.updateQueue = e.updateQueue, t = e.dependencies, n.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}, n.sibling = e.sibling, n.index = e.index, n.ref = e.ref, n.refCleanup = e.refCleanup, n;
	}
	function Ri(e, t) {
		e.flags &= 0x47f00002;
		var n = e.alternate;
		return n === null ? (e.childLanes = 0, e.lanes = t, e.child = null, e.subtreeFlags = 0, e.memoizedProps = null, e.memoizedState = null, e.updateQueue = null, e.dependencies = null, e.stateNode = null) : (e.childLanes = n.childLanes, e.lanes = n.lanes, e.child = n.child, e.subtreeFlags = 0, e.deletions = null, e.memoizedProps = n.memoizedProps, e.memoizedState = n.memoizedState, e.updateQueue = n.updateQueue, e.type = n.type, t = n.dependencies, e.dependencies = t === null ? null : {
			lanes: t.lanes,
			firstContext: t.firstContext
		}), e;
	}
	function zi(e, t, n, r, i, a) {
		var o = 0;
		if (r = e, typeof r == "function") Ii(r) && (o = 1);
		else if (typeof r == "string") o = qm(e, n, Ce.current) ? 26 : e === "html" || e === "head" || e === "body" ? 27 : 5;
		else e: switch (r) {
			case ce: return e = Fi(31, n, t, i), e.elementType = ce, e.lanes = a, e;
			case A: return Bi(n.children, i, a, t);
			case te:
				o = 8, i |= 24;
				break;
			case j: return e = Fi(12, n, t, i | 2), e.elementType = j, e.lanes = a, e;
			case ie: return e = Fi(13, n, t, i), e.elementType = ie, e.lanes = a, e;
			case ae: return e = Fi(19, n, t, i), e.elementType = ae, e.lanes = a, e;
			case le:
			case de: return e = i | 32, e = Fi(30, n, t, e), e.elementType = de, e.lanes = a, e.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}, e;
			default:
				if (typeof r == "object" && r) switch (r.$$typeof) {
					case ne:
						o = 10;
						break e;
					case M:
						o = 9;
						break e;
					case re:
						o = 11;
						break e;
					case oe:
						o = 14;
						break e;
					case se:
						o = 16, r = null;
						break e;
				}
				o = 29, n = Error(s(130, e === null ? "null" : typeof e, "")), r = null;
		}
		return t = Fi(o, n, t, i), t.elementType = e, t.type = r, t.lanes = a, t;
	}
	function Bi(e, t, n, r) {
		return e = Fi(7, e, r, t), e.lanes = n, e;
	}
	function Vi(e, t, n) {
		return e = Fi(6, e, null, t), e.lanes = n, e;
	}
	function Hi(e) {
		var t = Fi(18, null, null, 0);
		return t.stateNode = e, t;
	}
	function Ui(e, t, n) {
		return t = Fi(4, e.children === null ? [] : e.children, e.key, t), t.lanes = n, t.stateNode = {
			containerInfo: e.containerInfo,
			pendingChildren: null,
			implementation: e.implementation
		}, t;
	}
	var Wi = /* @__PURE__ */ new WeakMap();
	function Gi(e, t) {
		if (typeof e == "object" && e) {
			var n = Wi.get(e);
			return n === void 0 ? (t = {
				value: e,
				source: t,
				stack: Le(t)
			}, Wi.set(e, t), t) : n;
		}
		return {
			value: e,
			source: t,
			stack: Le(t)
		};
	}
	var Ki = [], qi = 0, Ji = null, Yi = 0, Xi = [], Zi = 0, Qi = null, $i = 1, ea = "";
	function ta(e, t) {
		Ki[qi++] = Yi, Ki[qi++] = Ji, Ji = e, Yi = t;
	}
	function na(e, t, n) {
		Xi[Zi++] = $i, Xi[Zi++] = ea, Xi[Zi++] = Qi, Qi = e;
		var r = $i;
		e = ea;
		var i = 32 - tt(r) - 1;
		r &= ~(1 << i), n += 1;
		var a = 32 - tt(t) + i;
		if (30 < a) {
			var o = i - i % 5;
			a = (r & (1 << o) - 1).toString(32), r >>= o, i -= o, $i = 1 << 32 - tt(t) + i | n << i | r, ea = a + e;
		} else $i = 1 << a | n << i | r, ea = e;
	}
	function ra(e) {
		e.return !== null && (ta(e, 1), na(e, 1, 0));
	}
	function ia(e) {
		for (; e === Ji;) Ji = Ki[--qi], Ki[qi] = null, Yi = Ki[--qi], Ki[qi] = null;
		for (; e === Qi;) Qi = Xi[--Zi], Xi[Zi] = null, ea = Xi[--Zi], Xi[Zi] = null, $i = Xi[--Zi], Xi[Zi] = null;
	}
	function aa(e, t) {
		Xi[Zi++] = $i, Xi[Zi++] = ea, Xi[Zi++] = Qi, $i = t.id, ea = t.overflow, Qi = e;
	}
	var oa = null, L = null, R = !1, sa = null, ca = !1, la = Error(s(519));
	function ua(e) {
		throw ga(Gi(Error(s(418, 1 < arguments.length && arguments[1] !== void 0 && arguments[1] ? "text" : "HTML", "")), e)), la;
	}
	function da(e) {
		var t = e.stateNode, n = e.type, r = e.memoizedProps;
		switch (t[Tt] = e, t[Et] = r, n) {
			case "dialog":
				Q("cancel", t), Q("close", t);
				break;
			case "iframe":
			case "object":
			case "embed":
				Q("load", t);
				break;
			case "video":
			case "audio":
				for (n = 0; n < zf.length; n++) Q(zf[n], t);
				break;
			case "source":
				Q("error", t);
				break;
			case "img":
			case "image":
			case "link":
				Q("error", t), Q("load", t);
				break;
			case "details":
				Q("toggle", t);
				break;
			case "input":
				Q("invalid", t), cn(t, r.value, r.defaultValue, r.checked, r.defaultChecked, r.type, r.name, !0);
				break;
			case "select":
				Q("invalid", t);
				break;
			case "textarea": Q("invalid", t), fn(t, r.value, r.defaultValue, r.children);
		}
		n = r.children, typeof n != "string" && typeof n != "number" && typeof n != "bigint" || t.textContent === "" + n || !0 === r.suppressHydrationWarning || ep(t.textContent, n) ? (r.popover != null && (Q("beforetoggle", t), Q("toggle", t)), r.onScroll != null && Q("scroll", t), r.onScrollEnd != null && Q("scrollend", t), r.onClick != null && (t.onclick = xn), t = !0) : t = !1, t || ua(e, !0);
	}
	function fa(e) {
		for (oa = e.return; oa;) switch (oa.tag) {
			case 5:
			case 31:
			case 13:
				ca = !1;
				return;
			case 27:
			case 3:
				ca = !0;
				return;
			default: oa = oa.return;
		}
	}
	function pa(e) {
		if (e !== oa) return !1;
		if (!R) return fa(e), R = !0, !1;
		var t = e.tag, n;
		if ((n = t !== 3 && t !== 27) && ((n = t === 5) && (n = e.type, n = n === "form" || n === "button" || pp(e.type, e.memoizedProps)), n = !n), n && L && ua(e), fa(e), t === 13) {
			if (e = e.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(s(317));
			L = dm(e);
		} else if (t === 31) {
			if (e = e.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(s(317));
			L = dm(e);
		} else t === 27 ? (t = L, Sp(e.type) ? (e = um, um = null, L = e) : L = t) : L = oa ? lm(e.stateNode.nextSibling) : null;
		return !0;
	}
	function ma() {
		L = oa = null, R = !1;
	}
	function ha() {
		var e = sa;
		return e !== null && (pd === null ? pd = e : pd.push.apply(pd, e), sa = null), e;
	}
	function ga(e) {
		sa === null ? sa = [e] : sa.push(e);
	}
	var _a = xe(null), va = null, ya = null;
	function ba(e, t, n) {
		F(_a, t._currentValue), t._currentValue = n;
	}
	function xa(e) {
		e._currentValue = _a.current, Se(_a);
	}
	function Sa(e, t, n) {
		for (; e !== null;) {
			var r = e.alternate;
			if ((e.childLanes & t) === t ? r !== null && (r.childLanes & t) !== t && (r.childLanes |= t) : (e.childLanes |= t, r !== null && (r.childLanes |= t)), e === n) break;
			e = e.return;
		}
	}
	function Ca(e, t, n, r) {
		var i = e.child;
		for (i !== null && (i.return = e); i !== null;) {
			var a = i.dependencies;
			if (a !== null) {
				var o = i.child;
				a = a.firstContext;
				e: for (; a !== null;) {
					var c = a;
					a = i;
					for (var l = 0; l < t.length; l++) if (c.context === t[l]) {
						a.lanes |= n, c = a.alternate, c !== null && (c.lanes |= n), Sa(a.return, n, e), r || (o = null);
						break e;
					}
					a = c.next;
				}
			} else if (i.tag === 18) {
				if (o = i.return, o === null) throw Error(s(341));
				o.lanes |= n, a = o.alternate, a !== null && (a.lanes |= n), Sa(o, n, e), o = null;
			} else i.tag === 13 && i.memoizedState !== null && i.memoizedState.dehydrated === null ? (i.lanes |= n, o = i.alternate, o !== null && (o.lanes |= n), Sa(i.return, n, e), o = i.child, o = o === null ? null : o.sibling) : o = i.child;
			if (o !== null) o.return = i;
			else for (o = i; o !== null;) {
				if (o === e) {
					o = null;
					break;
				}
				if (i = o.sibling, i !== null) {
					i.return = o.return, o = i;
					break;
				}
				o = o.return;
			}
			i = o;
		}
	}
	function wa(e, t, n, r) {
		e = null;
		for (var i = t, a = !1; i !== null;) {
			if (!a) {
				if (i.flags & 524288) a = !0;
				else if (i.flags & 262144) break;
			}
			if (i.tag === 10) {
				var o = i.alternate;
				if (o === null) throw Error(s(387));
				if (o = o.memoizedProps, o !== null) {
					var c = i.type;
					Wr(i.pendingProps.value, o.value) || (e === null ? e = [c] : e.push(c));
				}
			} else if (i === Ee.current) {
				if (o = i.alternate, o === null) throw Error(s(387));
				o.memoizedState.memoizedState !== i.memoizedState.memoizedState && (e === null ? e = [sh] : e.push(sh));
			}
			i = i.return;
		}
		return e !== null && Ca(t, e, n, r), t.flags |= 262144, e !== null;
	}
	function Ta(e) {
		for (e = e.firstContext; e !== null;) {
			if (!Wr(e.context._currentValue, e.memoizedValue)) return !0;
			e = e.next;
		}
		return !1;
	}
	function Ea(e) {
		va = e, ya = null, e = e.dependencies, e !== null && (e.firstContext = null);
	}
	function Da(e) {
		return ka(va, e);
	}
	function Oa(e, t) {
		return va === null && Ea(e), ka(e, t);
	}
	function ka(e, t) {
		var n = t._currentValue;
		if (t = {
			context: t,
			memoizedValue: n,
			next: null
		}, ya === null) {
			if (e === null) throw Error(s(308));
			ya = t, e.dependencies = {
				lanes: 0,
				firstContext: t
			}, e.flags |= 524288;
		} else ya = ya.next = t;
		return n;
	}
	var Aa = typeof AbortController < "u" ? AbortController : function() {
		var e = [], t = this.signal = {
			aborted: !1,
			addEventListener: function(t, n) {
				e.push(n);
			}
		};
		this.abort = function() {
			t.aborted = !0, e.forEach(function(e) {
				return e();
			});
		};
	}, ja = t.unstable_scheduleCallback, Ma = t.unstable_NormalPriority, Na = {
		$$typeof: ne,
		Consumer: null,
		Provider: null,
		_currentValue: null,
		_currentValue2: null,
		_threadCount: 0
	};
	function Pa() {
		return {
			controller: new Aa(),
			data: /* @__PURE__ */ new Map(),
			refCount: 0
		};
	}
	function Fa(e) {
		e.refCount--, e.refCount === 0 && ja(Ma, function() {
			e.controller.abort();
		});
	}
	function Ia(e, t) {
		if (e.pendingLanes & 4194048) {
			var n = e.transitionTypes;
			for (n === null && (n = e.transitionTypes = []), e = 0; e < t.length; e++) {
				var r = t[e];
				n.indexOf(r) === -1 && n.push(r);
			}
		}
	}
	var La = null;
	function Ra(e) {
		var t = e.transitionTypes;
		return e.transitionTypes = null, t;
	}
	var za = null, Ba = 0, Va = 0, Ha = null;
	function Ua(e, t) {
		if (za === null) {
			var n = za = [];
			Ba = 0, Va = Pf(), Ha = {
				status: "pending",
				value: void 0,
				then: function(e) {
					n.push(e);
				}
			};
		}
		return Ba++, t.then(Wa, Wa), t;
	}
	function Wa() {
		if (--Ba === 0 && (La = null, za !== null)) {
			Ha !== null && (Ha.status = "fulfilled");
			var e = za;
			za = null, Va = 0, Ha = null;
			for (var t = 0; t < e.length; t++) (0, e[t])();
		}
	}
	function Ga(e, t) {
		var n = [], r = {
			status: "pending",
			value: null,
			reason: null,
			then: function(e) {
				n.push(e);
			}
		};
		return e.then(function() {
			r.status = "fulfilled", r.value = t;
			for (var e = 0; e < n.length; e++) (0, n[e])(t);
		}, function(e) {
			for (r.status = "rejected", r.reason = e, e = 0; e < n.length; e++) (0, n[e])(void 0);
		}), r;
	}
	var Ka = N.S;
	N.S = function(e, t) {
		if (gd = Ue(), typeof t == "object" && t && typeof t.then == "function" && Ua(e, t), La !== null) for (var n = bf; n !== null;) Ia(n, La), n = n.next;
		if (n = e.types, n !== null) {
			for (var r = bf; r !== null;) Ia(r, n), r = r.next;
			if (Va !== 0) {
				r = La, r === null && (r = La = []);
				for (var i = 0; i < n.length; i++) {
					var a = n[i];
					r.indexOf(a) === -1 && r.push(a);
				}
			}
		}
		Ka !== null && Ka(e, t);
	};
	var qa = xe(null);
	function Ja() {
		var e = qa.current;
		return e === null ? G.pooledCache : e;
	}
	function Ya(e, t) {
		t === null ? F(qa, qa.current) : F(qa, t.pool);
	}
	function Xa() {
		var e = Ja();
		return e === null ? null : {
			parent: Na._currentValue,
			pool: e
		};
	}
	var Za = Error(s(460)), Qa = Error(s(474)), $a = Error(s(542)), eo = { then: function() {} };
	function to(e) {
		return e = e.status, e === "fulfilled" || e === "rejected";
	}
	function no(e, t, n) {
		switch (n = e[n], n === void 0 ? e.push(t) : n !== t && (t.then(xn, xn), t = n), t.status) {
			case "fulfilled": return t.value;
			case "rejected": throw e = t.reason, oo(e), e === void 0 && !("reason" in t) ? Error(s(600)) : e;
			default:
				if (typeof t.status == "string") t.then(xn, xn);
				else {
					if (e = G, e !== null && 100 < e.shellSuspendCounter) throw Error(s(482));
					e = t, e.status = "pending", e.then(function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "fulfilled", n.value = e;
						}
					}, function(e) {
						if (t.status === "pending") {
							var n = t;
							n.status = "rejected", n.reason = e;
						}
					});
				}
				switch (t.status) {
					case "fulfilled": return t.value;
					case "rejected": throw e = t.reason, oo(e), e;
				}
				throw io = t, Za;
		}
	}
	function ro(e) {
		try {
			return (0, e._init)(e._payload);
		} catch (e) {
			throw typeof e == "object" && e && typeof e.then == "function" ? (io = e, Za) : e;
		}
	}
	var io = null;
	function ao() {
		if (io === null) throw Error(s(459));
		var e = io;
		return io = null, e;
	}
	function oo(e) {
		if (e === Za || e === $a) throw Error(s(483));
	}
	var so = null, co = 0;
	function lo(e) {
		var t = co;
		return co += 1, so === null && (so = []), no(so, e, t);
	}
	function uo(e, t) {
		t = t.props.ref, e.ref = t === void 0 ? null : t;
	}
	function fo(e, t) {
		throw t.$$typeof === O ? Error(s(525)) : (e = Object.prototype.toString.call(t), Error(s(31, e === "[object Object]" ? "object with keys {" + Object.keys(t).join(", ") + "}" : e)));
	}
	function po(e) {
		function t(t, n) {
			if (e) {
				var r = t.deletions;
				r === null ? (t.deletions = [n], t.flags |= 16) : r.push(n);
			}
		}
		function n(n, r) {
			if (!e) return null;
			for (; r !== null;) t(n, r), r = r.sibling;
			return null;
		}
		function r(e) {
			for (var t = /* @__PURE__ */ new Map(); e !== null;) e.key === null ? t.set(e.index, e) : t.set(e.key, e), e = e.sibling;
			return t;
		}
		function i(e, t) {
			return e = Li(e, t), e.index = 0, e.sibling = null, e;
		}
		function a(t, n, r) {
			return t.index = r, e ? (r = t.alternate, r === null ? (t.flags |= 0x8000002, n) : (r = r.index, r < n ? (t.flags |= 2, n) : r)) : (t.flags |= 1048576, n);
		}
		function o(t) {
			return e && t.alternate === null && (t.flags |= 0x8000002), t;
		}
		function c(e, t, n, r) {
			return t === null || t.tag !== 6 ? (t = Vi(n, e.mode, r), t.return = e, t) : (t = i(t, n), t.return = e, t);
		}
		function l(e, t, n, r) {
			var a = n.type;
			return a === A ? (e = d(e, t, n.props.children, r, n.key), uo(e, n), e) : t !== null && (t.elementType === a || typeof a == "object" && a && a.$$typeof === se && ro(a) === t.type) ? (t = i(t, n.props), uo(t, n), t.return = e, t) : (t = zi(n.type, n.key, n.props, null, e.mode, r), uo(t, n), t.return = e, t);
		}
		function u(e, t, n, r) {
			return t === null || t.tag !== 4 || t.stateNode.containerInfo !== n.containerInfo || t.stateNode.implementation !== n.implementation ? (t = Ui(n, e.mode, r), t.return = e, t) : (t = i(t, n.children || []), t.return = e, t);
		}
		function d(e, t, n, r, a) {
			return t === null || t.tag !== 7 ? (t = Bi(n, e.mode, r, a), t.return = e, t) : (t = i(t, n), t.return = e, t);
		}
		function f(e, t, n) {
			if (typeof t == "string" && t !== "" || typeof t == "number" || typeof t == "bigint") return t = Vi("" + t, e.mode, n), t.return = e, t;
			if (typeof t == "object" && t) {
				switch (t.$$typeof) {
					case k: return n = zi(t.type, t.key, t.props, null, e.mode, n), uo(n, t), n.return = e, n;
					case ee: return t = Ui(t, e.mode, n), t.return = e, t;
					case se: return t = ro(t), f(e, t, n);
				}
				if (_e(t) || me(t)) return t = Bi(t, e.mode, n, null), t.return = e, t;
				if (typeof t.then == "function") return f(e, lo(t), n);
				if (t.$$typeof === ne) return f(e, Oa(e, t), n);
				fo(e, t);
			}
			return null;
		}
		function p(e, t, n, r) {
			var i = t === null ? null : t.key;
			if (typeof n == "string" && n !== "" || typeof n == "number" || typeof n == "bigint") return i === null ? c(e, t, "" + n, r) : null;
			if (typeof n == "object" && n) {
				switch (n.$$typeof) {
					case k: return n.key === i ? l(e, t, n, r) : null;
					case ee: return n.key === i ? u(e, t, n, r) : null;
					case se: return n = ro(n), p(e, t, n, r);
				}
				if (_e(n) || me(n)) return i === null ? d(e, t, n, r, null) : null;
				if (typeof n.then == "function") return p(e, t, lo(n), r);
				if (n.$$typeof === ne) return p(e, t, Oa(e, n), r);
				fo(e, n);
			}
			return null;
		}
		function m(e, t, n, r, i) {
			if (typeof r == "string" && r !== "" || typeof r == "number" || typeof r == "bigint") return e = e.get(n) || null, c(t, e, "" + r, i);
			if (typeof r == "object" && r) {
				switch (r.$$typeof) {
					case k: return e = e.get(r.key === null ? n : r.key) || null, l(t, e, r, i);
					case ee: return e = e.get(r.key === null ? n : r.key) || null, u(t, e, r, i);
					case se: return r = ro(r), m(e, t, n, r, i);
				}
				if (_e(r) || me(r)) return e = e.get(n) || null, d(t, e, r, i, null);
				if (typeof r.then == "function") return m(e, t, n, lo(r), i);
				if (r.$$typeof === ne) return m(e, t, n, Oa(t, r), i);
				fo(t, r);
			}
			return null;
		}
		function h(i, o, s, c) {
			for (var l = null, u = null, d = o, h = o = 0, g = null; d !== null && h < s.length; h++) {
				d.index > h ? (g = d, d = null) : g = d.sibling;
				var _ = p(i, d, s[h], c);
				if (_ === null) {
					d === null && (d = g);
					break;
				}
				e && d && _.alternate === null && t(i, d), o = a(_, o, h), u === null ? l = _ : u.sibling = _, u = _, d = g;
			}
			if (h === s.length) return n(i, d), R && ta(i, h), l;
			if (d === null) {
				for (; h < s.length; h++) d = f(i, s[h], c), d !== null && (o = a(d, o, h), u === null ? l = d : u.sibling = d, u = d);
				return R && ta(i, h), l;
			}
			for (d = r(d); h < s.length; h++) g = m(d, i, h, s[h], c), g !== null && (e && (_ = g.alternate, _ !== null && d.delete(_.key === null ? h : _.key)), o = a(g, o, h), u === null ? l = g : u.sibling = g, u = g);
			return e && d.forEach(function(e) {
				return t(i, e);
			}), R && ta(i, h), l;
		}
		function g(i, o, c, l) {
			if (c == null) throw Error(s(151));
			for (var u = null, d = null, h = o, g = o = 0, _ = null, v = c.next(); h !== null && !v.done; g++, v = c.next()) {
				h.index > g ? (_ = h, h = null) : _ = h.sibling;
				var y = p(i, h, v.value, l);
				if (y === null) {
					h === null && (h = _);
					break;
				}
				e && h && y.alternate === null && t(i, h), o = a(y, o, g), d === null ? u = y : d.sibling = y, d = y, h = _;
			}
			if (v.done) return n(i, h), R && ta(i, g), u;
			if (h === null) {
				for (; !v.done; g++, v = c.next()) v = f(i, v.value, l), v !== null && (o = a(v, o, g), d === null ? u = v : d.sibling = v, d = v);
				return R && ta(i, g), u;
			}
			for (h = r(h); !v.done; g++, v = c.next()) v = m(h, i, g, v.value, l), v !== null && (e && (_ = v.alternate, _ !== null && h.delete(_.key === null ? g : _.key)), o = a(v, o, g), d === null ? u = v : d.sibling = v, d = v);
			return e && h.forEach(function(e) {
				return t(i, e);
			}), R && ta(i, g), u;
		}
		function _(e, r, a, c) {
			if (typeof a == "object" && a && a.type === A && a.key === null && a.props.ref === void 0 && (a = a.props.children), typeof a == "object" && a) {
				switch (a.$$typeof) {
					case k:
						e: {
							for (var l = a.key; r !== null;) {
								if (r.key === l) {
									if (l = a.type, l === A) {
										if (r.tag === 7) {
											n(e, r.sibling), c = i(r, a.props.children), uo(c, a), c.return = e, e = c;
											break e;
										}
									} else if (r.elementType === l || typeof l == "object" && l && l.$$typeof === se && ro(l) === r.type) {
										n(e, r.sibling), c = i(r, a.props), uo(c, a), c.return = e, e = c;
										break e;
									}
									n(e, r);
									break;
								}
								t(e, r), r = r.sibling;
							}
							a.type === A ? (c = Bi(a.props.children, e.mode, c, a.key), uo(c, a), c.return = e, e = c) : (c = zi(a.type, a.key, a.props, null, e.mode, c), uo(c, a), c.return = e, e = c);
						}
						return o(e);
					case ee:
						e: {
							for (l = a.key; r !== null;) {
								if (r.key === l) {
									if (r.tag === 4 && r.stateNode.containerInfo === a.containerInfo && r.stateNode.implementation === a.implementation) {
										n(e, r.sibling), c = i(r, a.children || []), c.return = e, e = c;
										break e;
									}
									n(e, r);
									break;
								}
								t(e, r), r = r.sibling;
							}
							c = Ui(a, e.mode, c), c.return = e, e = c;
						}
						return o(e);
					case se: return a = ro(a), _(e, r, a, c);
				}
				if (_e(a)) return h(e, r, a, c);
				if (me(a)) {
					if (l = me(a), typeof l != "function") throw Error(s(150));
					return a = l.call(a), g(e, r, a, c);
				}
				if (typeof a.then == "function") return _(e, r, lo(a), c);
				if (a.$$typeof === ne) return _(e, r, Oa(e, a), c);
				fo(e, a);
			}
			return typeof a == "string" && a !== "" || typeof a == "number" || typeof a == "bigint" ? (a = "" + a, r !== null && r.tag === 6 ? (n(e, r.sibling), c = i(r, a), c.return = e, e = c) : (n(e, r), c = Vi(a, e.mode, c), c.return = e, e = c), o(e)) : n(e, r);
		}
		return function(e, t, n, r) {
			try {
				co = 0;
				var i = _(e, t, n, r);
				return so = null, i;
			} catch (t) {
				if (t === Za || t === $a) throw t;
				var a = Fi(29, t, null, e.mode);
				return a.lanes = r, a.return = e, a;
			}
		};
	}
	var mo = po(!0), ho = po(!1), go = !1;
	function _o(e) {
		e.updateQueue = {
			baseState: e.memoizedState,
			firstBaseUpdate: null,
			lastBaseUpdate: null,
			shared: {
				pending: null,
				lanes: 0,
				hiddenCallbacks: null
			},
			callbacks: null
		};
	}
	function vo(e, t) {
		e = e.updateQueue, t.updateQueue === e && (t.updateQueue = {
			baseState: e.baseState,
			firstBaseUpdate: e.firstBaseUpdate,
			lastBaseUpdate: e.lastBaseUpdate,
			shared: e.shared,
			callbacks: null
		});
	}
	function yo(e) {
		return {
			lane: e,
			tag: 0,
			payload: null,
			callback: null,
			next: null
		};
	}
	function bo(e, t, n) {
		var r = e.updateQueue;
		if (r === null) return null;
		if (r = r.shared, W & 2) {
			var i = r.pending;
			return i === null ? t.next = t : (t.next = i.next, i.next = t), r.pending = t, t = Mi(e), ji(e, null, n), t;
		}
		return Oi(e, r, t, n), Mi(e);
	}
	function xo(e, t, n) {
		if (t = t.updateQueue, t !== null && (t = t.shared, n & 4194048)) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, vt(e, n);
		}
	}
	function So(e, t) {
		var n = e.updateQueue, r = e.alternate;
		if (r !== null && (r = r.updateQueue, n === r)) {
			var i = null, a = null;
			if (n = n.firstBaseUpdate, n !== null) {
				do {
					var o = {
						lane: n.lane,
						tag: n.tag,
						payload: n.payload,
						callback: null,
						next: null
					};
					a === null ? i = a = o : a = a.next = o, n = n.next;
				} while (n !== null);
				a === null ? i = a = t : a = a.next = t;
			} else i = a = t;
			n = {
				baseState: r.baseState,
				firstBaseUpdate: i,
				lastBaseUpdate: a,
				shared: r.shared,
				callbacks: r.callbacks
			}, e.updateQueue = n;
		} else e = n.lastBaseUpdate, e === null ? n.firstBaseUpdate = t : e.next = t, n.lastBaseUpdate = t;
	}
	var Co = !1;
	function wo() {
		if (Co) {
			var e = Ha;
			if (e !== null) throw e;
		}
	}
	function To(e, t, n, r) {
		Co = !1;
		var i = e.updateQueue;
		go = !1;
		var a = i.firstBaseUpdate, o = i.lastBaseUpdate, s = i.shared.pending;
		if (s !== null) {
			i.shared.pending = null;
			var c = s, l = c.next;
			c.next = null, o === null ? a = l : o.next = l, o = c;
			var u = e.alternate;
			u !== null && (u = u.updateQueue, s = u.lastBaseUpdate, s !== o && (s === null ? u.firstBaseUpdate = l : s.next = l, u.lastBaseUpdate = c));
		}
		if (a !== null) {
			var d = i.baseState;
			o = 0, u = l = c = null, s = a;
			do {
				var f = s.lane & -536870913, p = f !== s.lane;
				if (p ? (q & f) === f : (r & f) === f) {
					f !== 0 && f === Va && (Co = !0), u !== null && (u = u.next = {
						lane: 0,
						tag: s.tag,
						payload: s.payload,
						callback: null,
						next: null
					});
					e: {
						var m = e, h = s;
						f = t;
						var g = n;
						switch (h.tag) {
							case 1:
								if (m = h.payload, typeof m == "function") {
									d = m.call(g, d, f);
									break e;
								}
								d = m;
								break e;
							case 3: m.flags = m.flags & -65537 | 128;
							case 0:
								if (m = h.payload, f = typeof m == "function" ? m.call(g, d, f) : m, f == null) break e;
								d = D({}, d, f);
								break e;
							case 2: go = !0;
						}
					}
					f = s.callback, f !== null && (e.flags |= 64, p && (e.flags |= 8192), p = i.callbacks, p === null ? i.callbacks = [f] : p.push(f));
				} else p = {
					lane: f,
					tag: s.tag,
					payload: s.payload,
					callback: s.callback,
					next: null
				}, u === null ? (l = u = p, c = d) : u = u.next = p, o |= f;
				if (s = s.next, s === null) {
					if (s = i.shared.pending, s === null) break;
					p = s, s = p.next, p.next = null, i.lastBaseUpdate = p, i.shared.pending = null;
				}
			} while (1);
			u === null && (c = d), i.baseState = c, i.firstBaseUpdate = l, i.lastBaseUpdate = u, a === null && (i.shared.lanes = 0), sd |= o, e.lanes = o, e.memoizedState = d;
		}
	}
	function Eo(e, t) {
		if (typeof e != "function") throw Error(s(191, e));
		e.call(t);
	}
	function Do(e, t) {
		var n = e.callbacks;
		if (n !== null) for (e.callbacks = null, e = 0; e < n.length; e++) Eo(n[e], t);
	}
	var Oo = xe(null), ko = xe(0);
	function Ao(e, t) {
		e = od, F(ko, e), F(Oo, t), od = e | t.baseLanes;
	}
	function jo() {
		F(ko, od), F(Oo, Oo.current);
	}
	function Mo() {
		od = ko.current, Se(Oo), Se(ko);
	}
	var No = xe(null), Po = null;
	function Fo(e) {
		var t = e.alternate;
		F(Bo, Bo.current & 1), F(No, e), Po === null && (t === null || Oo.current !== null || t.memoizedState !== null) && (Po = e);
	}
	function Io(e) {
		F(Bo, Bo.current), F(No, e), Po === null && (Po = e);
	}
	function Lo(e) {
		e.tag === 22 ? (F(Bo, Bo.current), F(No, e), Po === null && (Po = e)) : Ro();
	}
	function Ro() {
		F(Bo, Bo.current), F(No, No.current);
	}
	function zo(e) {
		Se(No), Po === e && (Po = null), Se(Bo);
	}
	var Bo = xe(0);
	function Vo(e, t) {
		F(No, No.current), F(Bo, t);
	}
	function Ho(e) {
		Se(Bo), Se(No), Po === e && (Po = null);
	}
	function Uo(e) {
		for (var t = e; t !== null;) {
			if (t.tag === 13) {
				var n = t.memoizedState;
				if (n !== null && (n = n.dehydrated, n === null || om(n) || sm(n))) return t;
			} else if (t.tag === 19 && t.memoizedProps.revealOrder !== "independent") {
				if (t.flags & 128) return t;
			} else if (t.child !== null) {
				t.child.return = t, t = t.child;
				continue;
			}
			if (t === e) break;
			for (; t.sibling === null;) {
				if (t.return === null || t.return === e) return null;
				t = t.return;
			}
			t.sibling.return = t.return, t = t.sibling;
		}
		return null;
	}
	var Wo = 0, z = null, B = null, Go = null, Ko = !1, qo = !1, Jo = !1, Yo = 0, Xo = 0, Zo = null, Qo = 0;
	function $o() {
		throw Error(s(321));
	}
	function es(e, t) {
		if (t === null) return !1;
		for (var n = 0; n < t.length && n < e.length; n++) if (!Wr(e[n], t[n])) return !1;
		return !0;
	}
	function ts(e, t, n, r, i, a) {
		return Wo = a, z = t, t.memoizedState = null, t.updateQueue = null, t.lanes = 0, N.H = e === null || e.memoizedState === null ? vc : yc, Jo = !1, a = n(r, i), Jo = !1, qo && (a = rs(t, n, r, i)), ns(e), a;
	}
	function ns(e) {
		N.H = _c;
		var t = B !== null && B.next !== null;
		if (Wo = 0, Go = B = z = null, Ko = !1, Xo = 0, Zo = null, t) throw Error(s(300));
		e === null || Ic || (e = e.dependencies, e !== null && Ta(e) && (Ic = !0));
	}
	function rs(e, t, n, r) {
		z = e;
		var i = 0;
		do {
			if (qo && (Zo = null), Xo = 0, qo = !1, 25 <= i) throw Error(s(301));
			if (i += 1, Go = B = null, e.updateQueue != null) {
				var a = e.updateQueue;
				a.lastEffect = null, a.events = null, a.stores = null, a.memoCache != null && (a.memoCache.index = 0);
			}
			N.H = bc, a = t(n, r);
		} while (qo);
		return a;
	}
	function is() {
		var e = N.H, t = e.useState()[0];
		return t = typeof t.then == "function" ? ds(t) : t, e = e.useState()[0], (B === null ? null : B.memoizedState) !== e && (z.flags |= 1024), t;
	}
	function as() {
		var e = Yo !== 0;
		return Yo = 0, e;
	}
	function os(e, t, n) {
		t.updateQueue = e.updateQueue, t.flags &= -2053, e.lanes &= ~n;
	}
	function ss(e) {
		if (Ko) {
			for (e = e.memoizedState; e !== null;) {
				var t = e.queue;
				t !== null && (t.pending = null), e = e.next;
			}
			Ko = !1;
		}
		Wo = 0, Go = B = z = null, qo = !1, Xo = Yo = 0, Zo = null;
	}
	function cs() {
		var e = {
			memoizedState: null,
			baseState: null,
			baseQueue: null,
			queue: null,
			next: null
		};
		return Go === null ? z.memoizedState = Go = e : Go = Go.next = e, Go;
	}
	function ls() {
		if (B === null) {
			var e = z.alternate;
			e = e === null ? null : e.memoizedState;
		} else e = B.next;
		var t = Go === null ? z.memoizedState : Go.next;
		if (t !== null) Go = t, B = e;
		else {
			if (e === null) throw z.alternate === null ? Error(s(467)) : Error(s(310));
			B = e, e = {
				memoizedState: B.memoizedState,
				baseState: B.baseState,
				baseQueue: B.baseQueue,
				queue: B.queue,
				next: null
			}, Go === null ? z.memoizedState = Go = e : Go = Go.next = e;
		}
		return Go;
	}
	function us() {
		return {
			lastEffect: null,
			events: null,
			stores: null,
			memoCache: null
		};
	}
	function ds(e) {
		var t = Xo;
		return Xo += 1, Zo === null && (Zo = []), e = no(Zo, e, t), t = z, (Go === null ? t.memoizedState : Go.next) === null && (t = t.alternate, N.H = t === null || t.memoizedState === null ? vc : yc), e;
	}
	function fs(e) {
		if (typeof e == "object" && e) {
			if (typeof e.then == "function") return ds(e);
			if (e.$$typeof === fe) return;
			if (e.$$typeof === ne) return Da(e);
		}
		throw Error(s(438, String(e)));
	}
	function ps(e) {
		var t = null, n = z.updateQueue;
		if (n !== null && (t = n.memoCache), t == null) {
			var r = z.alternate;
			r !== null && (r = r.updateQueue, r !== null && (r = r.memoCache, r != null && (t = {
				data: r.data.map(function(e) {
					return e.slice();
				}),
				index: 0
			})));
		}
		if (t ??= {
			data: [],
			index: 0
		}, n === null && (n = us(), z.updateQueue = n), n.memoCache = t, n = t.data[t.index], n === void 0) for (n = t.data[t.index] = Array(e), r = 0; r < e; r++) n[r] = ue;
		return t.index++, n;
	}
	function ms(e, t) {
		return typeof t == "function" ? t(e) : t;
	}
	function hs(e) {
		return gs(ls(), B, e);
	}
	function gs(e, t, n) {
		var r = e.queue;
		if (r === null) throw Error(s(311));
		r.lastRenderedReducer = n;
		var i = e.baseQueue, a = r.pending;
		if (a !== null) {
			if (i !== null) {
				var o = i.next;
				i.next = a.next, a.next = o;
			}
			t.baseQueue = i = a, r.pending = null;
		}
		if (a = e.baseState, i === null) e.memoizedState = a;
		else {
			t = i.next;
			var c = o = null, l = null, u = t, d = !1;
			do {
				var f = u.lane & -536870913;
				if (f === u.lane ? (Wo & f) === f : (q & f) === f) {
					var p = u.revertLane;
					if (p === 0) l !== null && (l = l.next = {
						lane: 0,
						revertLane: 0,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}), f === Va && (d = !0);
					else if ((Wo & p) === p) {
						u = u.next, p === Va && (d = !0);
						continue;
					} else f = {
						lane: 0,
						revertLane: u.revertLane,
						gesture: null,
						action: u.action,
						hasEagerState: u.hasEagerState,
						eagerState: u.eagerState,
						next: null
					}, l === null ? (c = l = f, o = a) : l = l.next = f, z.lanes |= p, sd |= p;
					f = u.action, Jo && n(a, f), a = u.hasEagerState ? u.eagerState : n(a, f);
				} else p = {
					lane: f,
					revertLane: u.revertLane,
					gesture: u.gesture,
					action: u.action,
					hasEagerState: u.hasEagerState,
					eagerState: u.eagerState,
					next: null
				}, l === null ? (c = l = p, o = a) : l = l.next = p, z.lanes |= f, sd |= f;
				u = u.next;
			} while (u !== null && u !== t);
			if (l === null ? o = a : l.next = c, !Wr(a, e.memoizedState) && (Ic = !0, d && (n = Ha, n !== null))) throw n;
			e.memoizedState = a, e.baseState = o, e.baseQueue = l, r.lastRenderedState = a;
		}
		return i === null && (r.lanes = 0), [e.memoizedState, r.dispatch];
	}
	function _s(e) {
		var t = ls(), n = t.queue;
		if (n === null) throw Error(s(311));
		n.lastRenderedReducer = e;
		var r = n.dispatch, i = n.pending, a = t.memoizedState;
		if (i !== null) {
			n.pending = null;
			var o = i = i.next;
			do
				a = e(a, o.action), o = o.next;
			while (o !== i);
			Wr(a, t.memoizedState) || (Ic = !0), t.memoizedState = a, t.baseQueue === null && (t.baseState = a), n.lastRenderedState = a;
		}
		return [a, r];
	}
	function vs(e, t, n) {
		var r = z, i = ls(), a = R;
		if (a) {
			if (n === void 0) throw Error(s(407));
			n = n();
		} else n = t();
		var o = !Wr((B || i).memoizedState, n);
		if (o && (i.memoizedState = n, Ic = !0), i = i.queue, Us(xs.bind(null, r, i, e), [e]), e = i.getSnapshot !== t || o || Go !== null && !!(Go.memoizedState.tag & 1), Rs(e ? 9 : 8, { destroy: void 0 }, bs.bind(null, r, i, n, t), null), e) {
			if (r.flags |= 2048, G === null) throw Error(s(349));
			a || Wo & 127 || ys(r, t, n);
		}
		return n;
	}
	function ys(e, t, n) {
		e.flags |= 16384, e = {
			getSnapshot: t,
			value: n
		}, t = z.updateQueue, t === null ? (t = us(), z.updateQueue = t, t.stores = [e]) : (n = t.stores, n === null ? t.stores = [e] : n.push(e));
	}
	function bs(e, t, n, r) {
		t.value = n, t.getSnapshot = r, Ss(t) && Cs(e);
	}
	function xs(e, t, n) {
		return n(function() {
			Ss(t) && Cs(e);
		});
	}
	function Ss(e) {
		var t = e.getSnapshot;
		e = e.value;
		try {
			var n = t();
			return !Wr(e, n);
		} catch {
			return !0;
		}
	}
	function Cs(e) {
		var t = Ai(e, 2);
		t !== null && Pd(t, e, 2);
	}
	function ws(e) {
		var t = cs();
		if (typeof e == "function") {
			var n = e;
			if (e = n(), Jo) {
				et(!0);
				try {
					n();
				} finally {
					et(!1);
				}
			}
		}
		return t.memoizedState = t.baseState = e, t.queue = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: ms,
			lastRenderedState: e
		}, t;
	}
	function Ts(e, t, n, r) {
		return e.baseState = n, gs(e, B, typeof r == "function" ? r : ms);
	}
	function Es(e, t, n, r, i) {
		if (mc(e)) throw Error(s(485));
		if (e = t.action, e !== null) {
			var a = {
				payload: i,
				action: e,
				next: null,
				isTransition: !0,
				status: "pending",
				value: null,
				reason: null,
				listeners: [],
				then: function(e) {
					a.listeners.push(e);
				}
			};
			N.T === null ? a.isTransition = !1 : n(!0), r(a), n = t.pending, n === null ? (a.next = t.pending = a, Ds(t, a)) : (a.next = n.next, t.pending = n.next = a);
		}
	}
	function Ds(e, t) {
		var n = t.action, r = t.payload, i = e.state;
		if (t.isTransition) {
			var a = N.T, o = {};
			o.types = a === null ? null : a.types, N.T = o;
			try {
				var s = n(i, r), c = N.S;
				c !== null && c(o, s), Os(e, t, s);
			} catch (n) {
				As(e, t, n);
			} finally {
				a !== null && o.types !== null && (a.types = o.types), N.T = a;
			}
		} else try {
			a = n(i, r), Os(e, t, a);
		} catch (n) {
			As(e, t, n);
		}
	}
	function Os(e, t, n) {
		typeof n == "object" && n && typeof n.then == "function" ? n.then(function(n) {
			ks(e, t, n);
		}, function(n) {
			return As(e, t, n);
		}) : ks(e, t, n);
	}
	function ks(e, t, n) {
		t.status = "fulfilled", t.value = n, js(t), e.state = n, t = e.pending, t !== null && (n = t.next, n === t ? e.pending = null : (n = n.next, t.next = n, Ds(e, n)));
	}
	function As(e, t, n) {
		var r = e.pending;
		if (e.pending = null, r !== null) {
			r = r.next;
			do
				t.status = "rejected", t.reason = n, js(t), t = t.next;
			while (t !== r);
		}
		e.action = null;
	}
	function js(e) {
		e = e.listeners;
		for (var t = 0; t < e.length; t++) (0, e[t])();
	}
	function Ms(e, t) {
		return t;
	}
	function Ns(e, t) {
		if (R) {
			var n = G.formState;
			if (n !== null) {
				e: {
					var r = z;
					if (R) {
						if (L) {
							t: {
								for (var i = L, a = ca; i.nodeType !== 8;) if (!a || (i = lm(i.nextSibling), i === null)) {
									i = null;
									break t;
								}
								a = i.data, i = a === "F!" || a === "F" ? i : null;
							}
							if (i) {
								L = lm(i.nextSibling), r = i.data === "F!";
								break e;
							}
						}
						ua(r);
					}
					r = !1;
				}
				r && (t = n[0]);
			}
		}
		return n = cs(), n.memoizedState = n.baseState = t, r = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: Ms,
			lastRenderedState: t
		}, n.queue = r, n = dc.bind(null, z, r), r.dispatch = n, r = ws(!1), a = pc.bind(null, z, !1, r.queue), r = cs(), i = {
			state: t,
			dispatch: null,
			action: e,
			pending: null
		}, r.queue = i, n = Es.bind(null, z, i, a, n), i.dispatch = n, r.memoizedState = e, [
			t,
			n,
			!1
		];
	}
	function Ps(e) {
		return Fs(ls(), B, e);
	}
	function Fs(e, t, n) {
		if (t = gs(e, t, Ms)[0], e = hs(ms)[0], typeof t == "object" && t && typeof t.then == "function") try {
			var r = ds(t);
		} catch (e) {
			throw e === Za ? $a : e;
		}
		else r = t;
		t = ls();
		var i = t.queue, a = i.dispatch;
		return n !== t.memoizedState && (z.flags |= 2048, Rs(9, { destroy: void 0 }, Is.bind(null, i, n), null)), [
			r,
			a,
			e
		];
	}
	function Is(e, t) {
		e.action = t;
	}
	function Ls(e) {
		var t = ls(), n = B;
		if (n !== null) return Fs(t, n, e);
		ls(), t = t.memoizedState, n = ls();
		var r = n.queue.dispatch;
		return n.memoizedState = e, [
			t,
			r,
			!1
		];
	}
	function Rs(e, t, n, r) {
		return e = {
			tag: e,
			create: n,
			deps: r,
			inst: t,
			next: null
		}, t = z.updateQueue, t === null && (t = us(), z.updateQueue = t), n = t.lastEffect, n === null ? t.lastEffect = e.next = e : (r = n.next, n.next = e, e.next = r, t.lastEffect = e), e;
	}
	function zs() {
		return ls().memoizedState;
	}
	function Bs(e, t, n, r) {
		var i = cs();
		z.flags |= e, i.memoizedState = Rs(1 | t, { destroy: void 0 }, n, r === void 0 ? null : r);
	}
	function Vs(e, t, n, r) {
		var i = ls();
		r = r === void 0 ? null : r;
		var a = i.memoizedState.inst;
		B !== null && r !== null && es(r, B.memoizedState.deps) ? i.memoizedState = Rs(t, a, n, r) : (z.flags |= e, i.memoizedState = Rs(1 | t, a, n, r));
	}
	function Hs(e, t) {
		Bs(8390656, 8, e, t);
	}
	function Us(e, t) {
		Vs(2048, 8, e, t);
	}
	function Ws(e) {
		z.flags |= 4;
		var t = z.updateQueue;
		if (t === null) t = us(), z.updateQueue = t, t.events = [e];
		else {
			var n = t.events;
			n === null ? t.events = [e] : n.push(e);
		}
	}
	function Gs(e) {
		var t = ls().memoizedState;
		return Ws({
			ref: t,
			nextImpl: e
		}), function() {
			if (W & 2) throw Error(s(440));
			return t.impl.apply(void 0, arguments);
		};
	}
	function Ks(e, t) {
		return Vs(4, 2, e, t);
	}
	function qs(e, t) {
		return Vs(4, 4, e, t);
	}
	function Js(e, t) {
		if (typeof t == "function") {
			e = e();
			var n = t(e);
			return function() {
				typeof n == "function" ? n() : t(null);
			};
		}
		if (t != null) return e = e(), t.current = e, function() {
			t.current = null;
		};
	}
	function Ys(e, t, n) {
		n = n == null ? null : n.concat([e]), Vs(4, 4, Js.bind(null, t, e), n);
	}
	function Xs() {}
	function Zs(e, t) {
		var n = ls();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		return t !== null && es(t, r[1]) ? r[0] : (n.memoizedState = [e, t], e);
	}
	function Qs(e, t) {
		var n = ls();
		t = t === void 0 ? null : t;
		var r = n.memoizedState;
		if (t !== null && es(t, r[1])) return r[0];
		if (r = e(), Jo) {
			et(!0);
			try {
				e();
			} finally {
				et(!1);
			}
		}
		return n.memoizedState = [r, t], r;
	}
	function $s(e, t, n) {
		return n === void 0 || Wo & 0x40000000 && !(q & 261930) ? e.memoizedState = t : (e.memoizedState = n, e = Md(), z.lanes |= e, sd |= e, n);
	}
	function ec(e, t, n, r) {
		return Wr(n, t) ? n : Oo.current === null ? !(Wo & 106) || Wo & 0x40000000 && !(q & 261930) ? (Ic = !0, e.memoizedState = n) : (e = Md(), z.lanes |= e, sd |= e, t) : (e = $s(e, n, r), Wr(e, t) || (Ic = !0), e);
	}
	function tc(e, t, n, r, i) {
		var a = P.p;
		P.p = a !== 0 && 8 > a ? a : 8;
		var o = N.T, s = {};
		s.types = o === null ? null : o.types, N.T = s, pc(e, !1, t, n);
		try {
			var c = i(), l = N.S;
			l !== null && l(s, c), typeof c == "object" && c && typeof c.then == "function" ? fc(e, t, Ga(c, r), jd(e)) : fc(e, t, r, jd(e));
		} catch (n) {
			fc(e, t, {
				then: function() {},
				status: "rejected",
				reason: n
			}, jd());
		} finally {
			P.p = a, o !== null && s.types !== null && (o.types = s.types), N.T = o;
		}
	}
	function nc() {}
	function rc(e, t, n, r) {
		if (e.tag !== 5) throw Error(s(476));
		tc(e, ic(e).queue, t, ve, n === null ? nc : function() {
			return ac(e), n(r);
		});
	}
	function ic(e) {
		var t = e.memoizedState;
		if (t !== null) return t;
		t = {
			memoizedState: ve,
			baseState: ve,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: ms,
				lastRenderedState: ve
			},
			next: null
		};
		var n = {};
		return t.next = {
			memoizedState: n,
			baseState: n,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: ms,
				lastRenderedState: n
			},
			next: null
		}, e.memoizedState = t, e = e.alternate, e !== null && (e.memoizedState = t), t;
	}
	function ac(e) {
		var t = ic(e);
		t.next === null && (t = e.alternate.memoizedState), fc(e, t.next.queue, {}, jd());
	}
	function oc() {
		return Da(sh);
	}
	function sc() {
		return ls().memoizedState;
	}
	function cc() {
		return ls().memoizedState;
	}
	function lc(e) {
		for (var t = e.return; t !== null;) {
			switch (t.tag) {
				case 24:
				case 3:
					var n = jd();
					e = yo(n);
					var r = bo(t, e, n);
					r !== null && (Pd(r, t, n), xo(r, t, n)), t = { cache: Pa() }, e.payload = t;
					return;
			}
			t = t.return;
		}
	}
	function uc(e, t, n) {
		var r = jd();
		n = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, mc(e) ? hc(t, n) : (n = ki(e, t, n, r), n !== null && (Pd(n, e, r), gc(n, t, r)));
	}
	function dc(e, t, n) {
		fc(e, t, n, jd());
	}
	function fc(e, t, n, r) {
		var i = {
			lane: r,
			revertLane: 0,
			gesture: null,
			action: n,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (mc(e)) hc(t, i);
		else {
			var a = e.alternate;
			if (e.lanes === 0 && (a === null || a.lanes === 0) && (a = t.lastRenderedReducer, a !== null)) try {
				var o = t.lastRenderedState, s = a(o, n);
				if (i.hasEagerState = !0, i.eagerState = s, Wr(s, o)) return Oi(e, t, i, 0), G === null && Di(), !1;
			} catch {}
			if (n = ki(e, t, i, r), n !== null) return Pd(n, e, r), gc(n, t, r), !0;
		}
		return !1;
	}
	function pc(e, t, n, r) {
		if (r = {
			lane: 2,
			revertLane: Pf(),
			gesture: null,
			action: r,
			hasEagerState: !1,
			eagerState: null,
			next: null
		}, mc(e)) {
			if (t) throw Error(s(479));
		} else t = ki(e, n, r, 2), t !== null && Pd(t, e, 2);
	}
	function mc(e) {
		var t = e.alternate;
		return e === z || t !== null && t === z;
	}
	function hc(e, t) {
		qo = Ko = !0;
		var n = e.pending;
		n === null ? t.next = t : (t.next = n.next, n.next = t), e.pending = t;
	}
	function gc(e, t, n) {
		if (n & 4194048) {
			var r = t.lanes;
			r &= e.pendingLanes, n |= r, t.lanes = n, vt(e, n);
		}
	}
	var _c = {
		readContext: Da,
		use: fs,
		useCallback: $o,
		useContext: $o,
		useEffect: $o,
		useImperativeHandle: $o,
		useLayoutEffect: $o,
		useInsertionEffect: $o,
		useMemo: $o,
		useReducer: $o,
		useRef: $o,
		useState: $o,
		useDebugValue: $o,
		useDeferredValue: $o,
		useTransition: $o,
		useSyncExternalStore: $o,
		useId: $o,
		useHostTransitionStatus: $o,
		useFormState: $o,
		useActionState: $o,
		useOptimistic: $o,
		useMemoCache: $o,
		useCacheRefresh: $o,
		useEffectEvent: $o
	}, vc = {
		readContext: Da,
		use: fs,
		useCallback: function(e, t) {
			return cs().memoizedState = [e, t === void 0 ? null : t], e;
		},
		useContext: Da,
		useEffect: Hs,
		useImperativeHandle: function(e, t, n) {
			n = n == null ? null : n.concat([e]), Bs(4194308, 4, Js.bind(null, t, e), n);
		},
		useLayoutEffect: function(e, t) {
			return Bs(4194308, 4, e, t);
		},
		useInsertionEffect: function(e, t) {
			Bs(4, 2, e, t);
		},
		useMemo: function(e, t) {
			var n = cs();
			t = t === void 0 ? null : t;
			var r = e();
			if (Jo) {
				et(!0);
				try {
					e();
				} finally {
					et(!1);
				}
			}
			return n.memoizedState = [r, t], r;
		},
		useReducer: function(e, t, n) {
			var r = cs();
			if (n !== void 0) {
				var i = n(t);
				if (Jo) {
					et(!0);
					try {
						n(t);
					} finally {
						et(!1);
					}
				}
			} else i = t;
			return r.memoizedState = r.baseState = i, e = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: e,
				lastRenderedState: i
			}, r.queue = e, e = e.dispatch = uc.bind(null, z, e), [r.memoizedState, e];
		},
		useRef: function(e) {
			var t = cs();
			return e = { current: e }, t.memoizedState = e;
		},
		useState: function(e) {
			e = ws(e);
			var t = e.queue, n = dc.bind(null, z, t);
			return t.dispatch = n, [e.memoizedState, n];
		},
		useDebugValue: Xs,
		useDeferredValue: function(e, t) {
			return $s(cs(), e, t);
		},
		useTransition: function() {
			var e = ws(!1);
			return e = tc.bind(null, z, e.queue, !0, !1), cs().memoizedState = e, [!1, e];
		},
		useSyncExternalStore: function(e, t, n) {
			var r = z, i = cs();
			if (R) {
				if (n === void 0) throw Error(s(407));
				n = n();
			} else {
				if (n = t(), G === null) throw Error(s(349));
				q & 127 || ys(r, t, n);
			}
			i.memoizedState = n;
			var a = {
				value: n,
				getSnapshot: t
			};
			return i.queue = a, Hs(xs.bind(null, r, a, e), [e]), r.flags |= 2048, Rs(9, { destroy: void 0 }, bs.bind(null, r, a, n, t), null), n;
		},
		useId: function() {
			var e = cs(), t = G.identifierPrefix;
			if (R) {
				var n = ea, r = $i;
				n = (r & ~(1 << 32 - tt(r) - 1)).toString(32) + n, t = "_" + t + "R_" + n, n = Yo++, 0 < n && (t += "H" + n.toString(32)), t += "_";
			} else n = Qo++, t = "_" + t + "r_" + n.toString(32) + "_";
			return e.memoizedState = t;
		},
		useHostTransitionStatus: oc,
		useFormState: Ns,
		useActionState: Ns,
		useOptimistic: function(e) {
			var t = cs();
			t.memoizedState = t.baseState = e;
			var n = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: null,
				lastRenderedState: null
			};
			return t.queue = n, t = pc.bind(null, z, !0, n), n.dispatch = t, [e, t];
		},
		useMemoCache: ps,
		useCacheRefresh: function() {
			return cs().memoizedState = lc.bind(null, z);
		},
		useEffectEvent: function(e) {
			var t = cs(), n = { impl: e };
			return t.memoizedState = n, function() {
				if (W & 2) throw Error(s(440));
				return n.impl.apply(void 0, arguments);
			};
		}
	}, yc = {
		readContext: Da,
		use: fs,
		useCallback: Zs,
		useContext: Da,
		useEffect: Us,
		useImperativeHandle: Ys,
		useInsertionEffect: Ks,
		useLayoutEffect: qs,
		useMemo: Qs,
		useReducer: hs,
		useRef: zs,
		useState: function() {
			return hs(ms);
		},
		useDebugValue: Xs,
		useDeferredValue: function(e, t) {
			return ec(ls(), B.memoizedState, e, t);
		},
		useTransition: function() {
			var e = hs(ms)[0], t = ls().memoizedState;
			return [typeof e == "boolean" ? e : ds(e), t];
		},
		useSyncExternalStore: vs,
		useId: sc,
		useHostTransitionStatus: oc,
		useFormState: Ps,
		useActionState: Ps,
		useOptimistic: function(e, t) {
			return Ts(ls(), B, e, t);
		},
		useMemoCache: ps,
		useCacheRefresh: cc,
		useEffectEvent: Gs
	}, bc = {
		readContext: Da,
		use: fs,
		useCallback: Zs,
		useContext: Da,
		useEffect: Us,
		useImperativeHandle: Ys,
		useInsertionEffect: Ks,
		useLayoutEffect: qs,
		useMemo: Qs,
		useReducer: _s,
		useRef: zs,
		useState: function() {
			return _s(ms);
		},
		useDebugValue: Xs,
		useDeferredValue: function(e, t) {
			var n = ls();
			return B === null ? $s(n, e, t) : ec(n, B.memoizedState, e, t);
		},
		useTransition: function() {
			var e = _s(ms)[0], t = ls().memoizedState;
			return [typeof e == "boolean" ? e : ds(e), t];
		},
		useSyncExternalStore: vs,
		useId: sc,
		useHostTransitionStatus: oc,
		useFormState: Ls,
		useActionState: Ls,
		useOptimistic: function(e, t) {
			var n = ls();
			return B === null ? (n.baseState = e, [e, n.queue.dispatch]) : Ts(n, B, e, t);
		},
		useMemoCache: ps,
		useCacheRefresh: cc,
		useEffectEvent: Gs
	};
	function xc(e, t, n, r) {
		t = e.memoizedState, n = n(r, t), n = n == null ? t : D({}, t, n), e.memoizedState = n, e.lanes === 0 && (e.updateQueue.baseState = n);
	}
	var Sc = {
		enqueueSetState: function(e, t, n) {
			e = e._reactInternals;
			var r = jd(), i = yo(r);
			i.payload = t, n != null && (i.callback = n), t = bo(e, i, r), t !== null && (Pd(t, e, r), xo(t, e, r));
		},
		enqueueReplaceState: function(e, t, n) {
			e = e._reactInternals;
			var r = jd(), i = yo(r);
			i.tag = 1, i.payload = t, n != null && (i.callback = n), t = bo(e, i, r), t !== null && (Pd(t, e, r), xo(t, e, r));
		},
		enqueueForceUpdate: function(e, t) {
			e = e._reactInternals;
			var n = jd(), r = yo(n);
			r.tag = 2, t != null && (r.callback = t), t = bo(e, r, n), t !== null && (Pd(t, e, n), xo(t, e, n));
		}
	};
	function Cc(e, t, n, r, i, a, o) {
		return e = e.stateNode, typeof e.shouldComponentUpdate == "function" ? e.shouldComponentUpdate(r, a, o) : t.prototype && t.prototype.isPureReactComponent ? !Gr(n, r) || !Gr(i, a) : !0;
	}
	function wc(e, t, n, r) {
		e = t.state, typeof t.componentWillReceiveProps == "function" && t.componentWillReceiveProps(n, r), typeof t.UNSAFE_componentWillReceiveProps == "function" && t.UNSAFE_componentWillReceiveProps(n, r), t.state !== e && Sc.enqueueReplaceState(t, t.state, null);
	}
	function Tc(e, t) {
		var n = t;
		if ("ref" in t) for (var r in n = {}, t) r !== "ref" && (n[r] = t[r]);
		if (e = e.defaultProps) for (var i in n === t && (n = D({}, n)), e) n[i] === void 0 && (n[i] = e[i]);
		return n;
	}
	function Ec(e) {
		Ci(e);
	}
	function Dc(e) {
		console.error(e);
	}
	function Oc(e) {
		Ci(e);
	}
	function kc(e, t) {
		try {
			(0, e.onUncaughtError)(t.value, { componentStack: t.stack });
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function Ac(e, t, n) {
		try {
			(0, e.onCaughtError)(n.value, {
				componentStack: n.stack,
				errorBoundary: t.tag === 1 ? t.stateNode : null
			});
		} catch (e) {
			setTimeout(function() {
				throw e;
			});
		}
	}
	function jc(e, t, n) {
		return n = yo(n), n.tag = 3, n.payload = { element: null }, n.callback = function() {
			kc(e, t);
		}, n;
	}
	function Mc(e) {
		return e = yo(e), e.tag = 3, e;
	}
	function Nc(e, t, n, r) {
		var i = n.type.getDerivedStateFromError;
		if (typeof i == "function") {
			var a = r.value;
			e.payload = function() {
				return i(a);
			}, e.callback = function() {
				Ac(t, n, r);
			};
		}
		var o = n.stateNode;
		o !== null && typeof o.componentDidCatch == "function" && (e.callback = function() {
			Ac(t, n, r), typeof i != "function" && (yd === null ? yd = /* @__PURE__ */ new Set([this]) : yd.add(this));
			var e = r.stack;
			this.componentDidCatch(r.value, { componentStack: e === null ? "" : e });
		});
	}
	function Pc(e, t, n, r, i) {
		if (n.flags |= 32768, typeof r == "object" && r && typeof r.then == "function") {
			if (t = n.alternate, t !== null && wa(t, n, i, !0), n = No.current, n !== null) {
				switch (n.tag) {
					case 31:
					case 13:
					case 19: return Po === null ? Kd() : n.alternate === null && Y === 0 && (Y = 3), n.flags &= -257, n.flags |= 65536, n.lanes = i, r === eo ? n.flags |= 16384 : (t = n.updateQueue, t === null ? n.updateQueue = /* @__PURE__ */ new Set([r]) : t.add(r), mf(e, r, i)), !1;
					case 22: return n.flags |= 65536, r === eo ? n.flags |= 16384 : (t = n.updateQueue, t === null ? (t = {
						transitions: null,
						markerInstances: null,
						retryQueue: /* @__PURE__ */ new Set([r])
					}, n.updateQueue = t) : (n = t.retryQueue, n === null ? t.retryQueue = /* @__PURE__ */ new Set([r]) : n.add(r)), mf(e, r, i)), !1;
				}
				throw Error(s(435, n.tag));
			}
			return mf(e, r, i), Kd(), !1;
		}
		if (R) return t = No.current, t === null ? (r !== la && (t = Error(s(423), { cause: r }), ga(Gi(t, n))), e = e.current.alternate, e.flags |= 65536, i &= -i, e.lanes |= i, r = Gi(r, n), i = jc(e.stateNode, r, i), So(e, i), Y !== 4 && (Y = 2)) : (!(t.flags & 65536) && (t.flags |= 256), t.flags |= 65536, t.lanes = i, r !== la && (e = Error(s(422), { cause: r }), ga(Gi(e, n)))), !1;
		var a = Error(s(520), { cause: r });
		if (a = Gi(a, n), fd === null ? fd = [a] : fd.push(a), Y !== 4 && (Y = 2), t === null) return !0;
		r = Gi(r, n), n = t;
		do {
			switch (n.tag) {
				case 3: return n.flags |= 65536, e = i & -i, n.lanes |= e, e = jc(n.stateNode, r, e), So(n, e), !1;
				case 1:
					if (t = n.type, a = n.stateNode, !(n.flags & 128) && (typeof t.getDerivedStateFromError == "function" || a !== null && typeof a.componentDidCatch == "function" && (yd === null || !yd.has(a)))) return n.flags |= 65536, i &= -i, n.lanes |= i, i = Mc(i), Nc(i, e, n, r), So(n, i), !1;
					break;
				case 22: if (n.memoizedState !== null) return n.flags |= 65536, !1;
			}
			n = n.return;
		} while (n !== null);
		return !1;
	}
	var Fc = Error(s(461)), Ic = !1;
	function Lc(e, t, n, r) {
		t.child = e === null ? ho(t, null, n, r) : mo(t, e.child, n, r);
	}
	function Rc(e, t, n, r, i) {
		n = n.render;
		var a = t.ref;
		if ("ref" in r) {
			var o = {};
			for (var s in r) s !== "ref" && (o[s] = r[s]);
		} else o = r;
		return Ea(t), r = ts(e, t, n, o, a, i), s = as(), e !== null && !Ic ? (os(e, t, i), fl(e, t, i)) : (R && s && ra(t), t.flags |= 1, Lc(e, t, r, i), t.child);
	}
	function zc(e, t, n, r, i) {
		if (e === null) {
			var a = n.type;
			return typeof a == "function" && !Ii(a) && a.defaultProps === void 0 && n.compare === null ? (t.tag = 15, t.type = a, Bc(e, t, a, r, i)) : (e = zi(n.type, null, r, t, t.mode, i), e.ref = t.ref, e.return = t, t.child = e);
		}
		if (a = e.child, !pl(e, i)) {
			var o = a.memoizedProps;
			if (n = n.compare, n = n === null ? Gr : n, n(o, r) && e.ref === t.ref) return fl(e, t, i);
		}
		return t.flags |= 1, e = Li(a, r), e.ref = t.ref, e.return = t, t.child = e;
	}
	function Bc(e, t, n, r, i) {
		if (e !== null) {
			var a = e.memoizedProps;
			if (Gr(a, r) && e.ref === t.ref) {
				if (Ic = !1, t.pendingProps = r = a, pl(e, i)) e.flags & 131072 && (Ic = !0);
				else return t.lanes = e.lanes, fl(e, t, i);
			}
		}
		return Jc(e, t, n, r, i);
	}
	function Vc(e, t, n, r) {
		var i = r.children, a = e === null ? null : e.memoizedState;
		if (e === null && t.stateNode === null && (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), r.mode === "hidden") {
			if (t.flags & 128) {
				if (a = a === null ? n : a.baseLanes | n, e !== null) {
					for (r = t.child = e.child, i = 0; r !== null;) i = i | r.lanes | r.childLanes, r = r.sibling;
					r = i & ~a;
				} else r = 0, t.child = null;
				return Uc(e, t, a, n, r);
			}
			if (n & 536870912) t.memoizedState = {
				baseLanes: 0,
				cachePool: null
			}, e !== null && Ya(t, a === null ? null : a.cachePool), a === null ? jo() : Ao(t, a), Lo(t);
			else return r = t.lanes = 536870912, Uc(e, t, a === null ? n : a.baseLanes | n, n, r);
		} else a === null ? (e !== null && Ya(t, null), jo(), Ro()) : (Ya(t, a.cachePool), Ao(t, a), Ro(), t.memoizedState = null);
		return Lc(e, t, i, n), t.child;
	}
	function Hc(e, t) {
		return e !== null && e.tag === 22 || t.stateNode !== null || (t.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		}), t.sibling;
	}
	function Uc(e, t, n, r, i) {
		var a = Ja();
		return a = a === null ? null : {
			parent: Na._currentValue,
			pool: a
		}, t.memoizedState = {
			baseLanes: n,
			cachePool: a
		}, e !== null && Ya(t, null), jo(), Lo(t), e !== null && wa(e, t, r, !0), t.childLanes = i, null;
	}
	function Wc(e, t) {
		return t = rl({
			mode: t.mode,
			children: t.children
		}, e.mode), t.ref = e.ref, e.child = t, t.return = e, t;
	}
	function Gc(e, t, n) {
		return mo(t, e.child, null, n), e = Wc(t, t.pendingProps), e.flags |= 2, zo(t), t.memoizedState = null, e;
	}
	function Kc(e, t, n) {
		var r = t.pendingProps, i = !!(t.flags & 128);
		if (t.flags &= -129, e === null) {
			if (R) {
				if (r.mode === "hidden") return e = Wc(t, r), t.lanes = 536870912, e.memoizedState = {
					baseLanes: 0,
					cachePool: null
				}, Hc(null, e);
				if (Io(t), (e = L) ? (e = am(e, ca), e = e !== null && e.data === "&" ? e : null, e !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: Qi === null ? null : {
						id: $i,
						overflow: ea
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = Hi(e), n.return = t, t.child = n, oa = t, L = null)) : e = null, e === null) throw ua(t);
				return t.lanes = 536870912, null;
			}
			return Wc(t, r);
		}
		var a = e.memoizedState;
		if (a !== null) {
			var o = a.dehydrated;
			if (Io(t), i) {
				if (t.flags & 256) t.flags &= -257, t = Gc(e, t, n);
				else if (t.memoizedState !== null) t.child = e.child, t.flags |= 128, t = null;
				else throw Error(s(558));
			} else if (Ic || wa(e, t, n, !1), i = (n & e.childLanes) !== 0, Ic || i) {
				if (Oo.current === null) {
					if (r = G, r !== null && (o = yt(r, n), o !== 0 && o !== a.retryLane)) throw a.retryLane = o, Ai(e, o), Pd(r, e, o), Fc;
					Kd();
				}
				t = Gc(e, t, n);
			} else e = a.treeContext, L = lm(o.nextSibling), oa = t, R = !0, sa = null, ca = !1, e !== null && aa(t, e), t = Wc(t, r), t.flags |= 0x8001000;
			return t;
		}
		return e = Li(e.child, {
			mode: r.mode,
			children: r.children
		}), e.ref = t.ref, t.child = e, e.return = t, e;
	}
	function qc(e, t) {
		var n = t.ref;
		if (n === null) e !== null && e.ref !== null && (t.flags |= 4194816);
		else {
			if (typeof n != "function" && typeof n != "object") throw Error(s(284));
			(e === null || e.ref !== n) && (t.flags |= 4194816);
		}
	}
	function Jc(e, t, n, r, i) {
		return Ea(t), n = ts(e, t, n, r, void 0, i), r = as(), e !== null && !Ic ? (os(e, t, i), fl(e, t, i)) : (R && r && ra(t), t.flags |= 1, Lc(e, t, n, i), t.child);
	}
	function Yc(e, t, n, r, i, a) {
		return Ea(t), t.updateQueue = null, n = rs(t, r, n, i), ns(e), r = as(), e !== null && !Ic ? (os(e, t, a), fl(e, t, a)) : (R && r && ra(t), t.flags |= 1, Lc(e, t, n, a), t.child);
	}
	function Xc(e, t, n, r, i) {
		if (Ea(t), t.stateNode === null) {
			var a = Ni, o = n.contextType;
			typeof o == "object" && o && (a = Da(o)), a = new n(r, a), t.memoizedState = a.state !== null && a.state !== void 0 ? a.state : null, a.updater = Sc, t.stateNode = a, a._reactInternals = t, a = t.stateNode, a.props = r, a.state = t.memoizedState, a.refs = {}, _o(t), o = n.contextType, a.context = typeof o == "object" && o ? Da(o) : Ni, a.state = t.memoizedState, o = n.getDerivedStateFromProps, typeof o == "function" && (xc(t, n, o, r), a.state = t.memoizedState), typeof n.getDerivedStateFromProps == "function" || typeof a.getSnapshotBeforeUpdate == "function" || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (o = a.state, typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount(), o !== a.state && Sc.enqueueReplaceState(a, a.state, null), To(t, r, a, i), wo(), a.state = t.memoizedState), typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !0;
		} else if (e === null) {
			a = t.stateNode;
			var s = t.memoizedProps, c = Tc(n, s);
			a.props = c;
			var l = a.context, u = n.contextType;
			o = Ni, typeof u == "object" && u && (o = Da(u));
			var d = n.getDerivedStateFromProps;
			u = typeof d == "function" || typeof a.getSnapshotBeforeUpdate == "function", s = t.pendingProps !== s, u || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (s || l !== o) && wc(t, a, r, o), go = !1;
			var f = t.memoizedState;
			a.state = f, To(t, r, a, i), wo(), l = t.memoizedState, s || f !== l || go ? (typeof d == "function" && (xc(t, n, d, r), l = t.memoizedState), (c = go || Cc(t, n, c, r, f, l, o)) ? (u || typeof a.UNSAFE_componentWillMount != "function" && typeof a.componentWillMount != "function" || (typeof a.componentWillMount == "function" && a.componentWillMount(), typeof a.UNSAFE_componentWillMount == "function" && a.UNSAFE_componentWillMount()), typeof a.componentDidMount == "function" && (t.flags |= 4194308)) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), t.memoizedProps = r, t.memoizedState = l), a.props = r, a.state = l, a.context = o, r = c) : (typeof a.componentDidMount == "function" && (t.flags |= 4194308), r = !1);
		} else {
			a = t.stateNode, vo(e, t), o = t.memoizedProps, u = Tc(n, o), a.props = u, d = t.pendingProps, f = a.context, l = n.contextType, c = Ni, typeof l == "object" && l && (c = Da(l)), s = n.getDerivedStateFromProps, (l = typeof s == "function" || typeof a.getSnapshotBeforeUpdate == "function") || typeof a.UNSAFE_componentWillReceiveProps != "function" && typeof a.componentWillReceiveProps != "function" || (o !== d || f !== c) && wc(t, a, r, c), go = !1, f = t.memoizedState, a.state = f, To(t, r, a, i), wo();
			var p = t.memoizedState;
			o !== d || f !== p || go || e !== null && e.dependencies !== null && Ta(e.dependencies) ? (typeof s == "function" && (xc(t, n, s, r), p = t.memoizedState), (u = go || Cc(t, n, u, r, f, p, c) || e !== null && e.dependencies !== null && Ta(e.dependencies)) ? (l || typeof a.UNSAFE_componentWillUpdate != "function" && typeof a.componentWillUpdate != "function" || (typeof a.componentWillUpdate == "function" && a.componentWillUpdate(r, p, c), typeof a.UNSAFE_componentWillUpdate == "function" && a.UNSAFE_componentWillUpdate(r, p, c)), typeof a.componentDidUpdate == "function" && (t.flags |= 4), typeof a.getSnapshotBeforeUpdate == "function" && (t.flags |= 1024)) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), t.memoizedProps = r, t.memoizedState = p), a.props = r, a.state = p, a.context = c, r = u) : (typeof a.componentDidUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 4), typeof a.getSnapshotBeforeUpdate != "function" || o === e.memoizedProps && f === e.memoizedState || (t.flags |= 1024), r = !1);
		}
		return a = r, qc(e, t), r = !!(t.flags & 128), a || r ? (a = t.stateNode, n = r && typeof n.getDerivedStateFromError != "function" ? null : a.render(), t.flags |= 1, e !== null && r ? (t.child = mo(t, e.child, null, i), t.child = mo(t, null, n, i)) : Lc(e, t, n, i), t.memoizedState = a.state, e = t.child) : e = fl(e, t, i), e;
	}
	function Zc(e, t, n, r) {
		return ma(), t.flags |= 256, Lc(e, t, n, r), t.child;
	}
	var Qc = {
		dehydrated: null,
		treeContext: null,
		retryLane: 0,
		hydrationErrors: null
	};
	function $c(e) {
		return {
			baseLanes: e,
			cachePool: Xa()
		};
	}
	function el(e, t, n) {
		return e = e === null ? 0 : e.childLanes & ~n, t && (e |= ud), e;
	}
	function tl(e, t, n) {
		var r = t.pendingProps, i = !1, a = !!(t.flags & 128), o;
		if ((o = a) || (o = e !== null && e.memoizedState === null ? !1 : !!(Bo.current & 2)), o && (i = !0, t.flags &= -129), o = !!(t.flags & 32), t.flags &= -33, e === null) {
			if (R) {
				if (i ? Fo(t) : Ro(), (e = L) ? (e = am(e, ca), e = e !== null && e.data !== "&" ? e : null, e !== null && (t.memoizedState = {
					dehydrated: e,
					treeContext: Qi === null ? null : {
						id: $i,
						overflow: ea
					},
					retryLane: 536870912,
					hydrationErrors: null
				}, n = Hi(e), n.return = t, t.child = n, oa = t, L = null)) : e = null, e === null) throw ua(t);
				return t.lanes = sm(e) ? 32 : 536870912, null;
			}
			return a = r.children, r = r.fallback, i ? (Ro(), i = t.mode, a = rl({
				mode: "hidden",
				children: a
			}, i), r = Bi(r, i, n, null), a.return = t, r.return = t, a.sibling = r, t.child = a, r = t.child, r.memoizedState = $c(n), r.childLanes = el(e, o, n), t.memoizedState = Qc, Hc(null, r)) : (Fo(t), nl(t, a));
		}
		var s = e.memoizedState;
		if (s !== null) {
			var c = s.dehydrated;
			if (c !== null) return al(e, t, a, o, r, c, s, n);
		}
		return i ? (Ro(), i = r.fallback, a = t.mode, s = e.child, c = s.sibling, r = Li(s, {
			mode: "hidden",
			children: r.children
		}), r.subtreeFlags = s.subtreeFlags & 0x47f00000, c === null ? (i = Bi(i, a, n, null), i.flags |= 2) : i = Li(c, i), i.return = t, r.return = t, r.sibling = i, t.child = r, Hc(null, r), r = t.child, i = e.child.memoizedState, i === null ? i = $c(n) : (a = i.cachePool, a === null ? a = Xa() : (s = Na._currentValue, a = a.parent === s ? a : {
			parent: s,
			pool: s
		}), i = {
			baseLanes: i.baseLanes | n,
			cachePool: a
		}), r.memoizedState = i, r.childLanes = el(e, o, n), t.memoizedState = Qc, Hc(e.child, r)) : (Fo(t), n = e.child, e = n.sibling, n = Li(n, {
			mode: "visible",
			children: r.children
		}), n.return = t, n.sibling = null, e !== null && (o = t.deletions, o === null ? (t.deletions = [e], t.flags |= 16) : o.push(e)), t.child = n, t.memoizedState = null, n);
	}
	function nl(e, t) {
		return t = rl({
			mode: "visible",
			children: t
		}, e.mode), t.return = e, e.child = t;
	}
	function rl(e, t) {
		return e = Fi(22, e, null, t), e.lanes = 0, e;
	}
	function il(e, t, n) {
		return mo(t, e.child, null, n), e = nl(t, t.pendingProps.children), e.flags |= 2, t.memoizedState = null, e;
	}
	function al(e, t, n, r, i, a, o, c) {
		if (n) return t.flags & 256 ? (Fo(t), t.flags &= -257, il(e, t, c)) : t.memoizedState === null ? (Ro(), a = i.fallback, o = t.mode, i = rl({
			mode: "visible",
			children: i.children
		}, o), a = Bi(a, o, c, null), a.flags |= 2, i.return = t, a.return = t, i.sibling = a, t.child = i, mo(t, e.child, null, c), i = t.child, i.memoizedState = $c(c), i.childLanes = el(e, r, c), t.memoizedState = Qc, Hc(null, i)) : (Ro(), t.child = e.child, t.flags |= 128, null);
		if (Fo(t), sm(a)) {
			if (r = a.nextSibling && a.nextSibling.dataset) var l = r.dgst;
			return r = l, r !== "" && (i = Error(s(419)), i.stack = "", i.digest = r, ga({
				value: i,
				source: null,
				stack: null
			})), il(e, t, c);
		}
		if (Ic || wa(e, t, c, !1), r = (c & e.childLanes) !== 0, Ic || r) {
			if (Oo.current !== null) return il(e, t, c);
			if (r = G, r !== null && (i = yt(r, c), i !== 0 && i !== o.retryLane)) throw o.retryLane = i, Ai(e, i), Pd(r, e, i), Fc;
			return om(a) || Kd(), il(e, t, c);
		}
		return om(a) ? (t.flags |= 192, t.child = e.child, null) : (e = o.treeContext, L = lm(a.nextSibling), oa = t, R = !0, sa = null, ca = !1, e !== null && aa(t, e), t = nl(t, i.children), t.flags |= 0x8001000, t);
	}
	function ol(e, t, n) {
		e.lanes |= t;
		var r = e.alternate;
		r !== null && (r.lanes |= t), Sa(e.return, t, n);
	}
	function sl(e) {
		for (var t = null; e !== null;) {
			var n = e.alternate;
			n !== null && Uo(n) === null && (t = e), e = e.sibling;
		}
		return t;
	}
	function cl(e, t, n, r, i, a) {
		var o = e.memoizedState;
		o === null ? e.memoizedState = {
			isBackwards: t,
			rendering: null,
			renderingStartTime: 0,
			last: r,
			tail: n,
			tailMode: i,
			treeForkCount: a
		} : (o.isBackwards = t, o.rendering = null, o.renderingStartTime = 0, o.last = r, o.tail = n, o.tailMode = i, o.treeForkCount = a);
	}
	function ll(e) {
		var t = e.child;
		for (e.child = null; t !== null;) {
			var n = t.sibling;
			t.sibling = e.child, e.child = t, t = n;
		}
	}
	function ul(e, t, n) {
		var r = t.pendingProps, i = r.revealOrder, a = r.tail;
		r = r.children;
		var o = Bo.current;
		if (t.flags & 128) return Vo(t, o), null;
		var s = !!(o & 2);
		if (s ? (o = o & 1 | 2, t.flags |= 128) : o &= 1, Vo(t, o), i === "backwards" && e !== null ? (ll(e), Lc(e, t, r, n), ll(e)) : Lc(e, t, r, n), r = R ? Yi : 0, !s && e !== null && e.flags & 128) e: for (e = t.child; e !== null;) {
			if (e.tag === 13) e.memoizedState !== null && ol(e, n, t);
			else if (e.tag === 19) ol(e, n, t);
			else if (e.child !== null) {
				e.child.return = e, e = e.child;
				continue;
			}
			if (e === t) break;
			for (; e.sibling === null;) {
				if (e.return === null || e.return === t) break e;
				e = e.return;
			}
			e.sibling.return = e.return, e = e.sibling;
		}
		switch (i) {
			case "backwards":
				n = sl(t.child), n === null ? (i = t.child, t.child = null) : (i = n.sibling, n.sibling = null, ll(t)), cl(t, !0, i, null, a, r);
				break;
			case "unstable_legacy-backwards":
				for (n = null, i = t.child, t.child = null; i !== null;) {
					if (e = i.alternate, e !== null && Uo(e) === null) {
						t.child = i;
						break;
					}
					e = i.sibling, i.sibling = n, n = i, i = e;
				}
				cl(t, !0, n, null, a, r);
				break;
			case "together":
				cl(t, !1, null, null, void 0, r);
				break;
			case "independent":
				t.memoizedState = null;
				break;
			default: n = sl(t.child), n === null ? (i = t.child, t.child = null) : (i = n.sibling, n.sibling = null), cl(t, !1, i, n, a, r);
		}
		return t.child;
	}
	function dl(e, t, n) {
		var r = t.pendingProps;
		return ba(t, t.type, r.value), Lc(e, t, r.children, n), t.child;
	}
	function fl(e, t, n) {
		if (e !== null && (t.dependencies = e.dependencies), sd |= t.lanes, (n & t.childLanes) === 0) {
			if (e !== null) {
				if (wa(e, t, n, !1), (n & t.childLanes) === 0) return null;
			} else return null;
		}
		if (e !== null && t.child !== e.child) throw Error(s(153));
		if (t.child !== null) {
			for (e = t.child, n = Li(e, e.pendingProps), t.child = n, n.return = t; e.sibling !== null;) e = e.sibling, n = n.sibling = Li(e, e.pendingProps), n.return = t;
			n.sibling = null;
		}
		return t.child;
	}
	function pl(e, t) {
		return (e.lanes & t) !== 0 || (e = e.dependencies, !!(e !== null && Ta(e)));
	}
	function ml(e, t, n) {
		switch (t.tag) {
			case 3:
				De(t, t.stateNode.containerInfo), ba(t, Na, e.memoizedState.cache), ma();
				break;
			case 27:
			case 5:
				ke(t);
				break;
			case 4:
				De(t, t.stateNode.containerInfo);
				break;
			case 10:
				ba(t, t.type, t.memoizedProps.value);
				break;
			case 31:
				if (t.memoizedState !== null) return t.flags |= 128, Io(t), null;
				break;
			case 13:
				var r = t.memoizedState;
				if (r !== null) {
					if (r.dehydrated !== null) return Fo(t), t.flags |= 128, null;
					r = wa(e, t, n, !1);
					var i = t.child.childLanes;
					return r || (n & i) !== 0 ? tl(e, t, n) : (Fo(t), e = fl(e, t, n), e === null ? null : e.sibling);
				}
				Fo(t);
				break;
			case 19:
				if (t.flags & 128) return ul(e, t, n);
				if (i = !!(e.flags & 128), r = (n & t.childLanes) !== 0, r ||= (wa(e, t, n, !1), (n & t.childLanes) !== 0), i) {
					if (r) return ul(e, t, n);
					t.flags |= 128;
				}
				if (i = t.memoizedState, i !== null && (i.rendering = null, i.tail = null, i.lastEffect = null), Vo(t, Bo.current), r) break;
				return null;
			case 22: return t.lanes = 0, Vc(e, t, n, t.pendingProps);
			case 24: ba(t, Na, e.memoizedState.cache);
		}
		return fl(e, t, n);
	}
	function hl(e, t, n) {
		if (e !== null) {
			if (e.memoizedProps !== t.pendingProps) Ic = !0;
			else {
				if (!pl(e, n) && !(t.flags & 128)) return Ic = !1, ml(e, t, n);
				Ic = !!(e.flags & 131072);
			}
		} else Ic = !1, R && t.flags & 1048576 && na(t, Yi, t.index);
		switch (t.lanes = 0, t.tag) {
			case 16:
				e: {
					var r = t.pendingProps;
					if (e = ro(t.elementType), t.type = e, typeof e == "function") Ii(e) ? (r = Tc(e, r), t.tag = 1, t = Xc(null, t, e, r, n)) : (t.tag = 0, t = Jc(null, t, e, r, n));
					else {
						if (e != null) {
							var i = e.$$typeof;
							if (i === re) {
								t.tag = 11, t = Rc(null, t, e, r, n);
								break e;
							}
							if (i === oe) {
								t.tag = 14, t = zc(null, t, e, r, n);
								break e;
							}
							if (i === ne) {
								t.tag = 10, t.type = e, t = dl(null, t, n);
								break e;
							}
						}
						throw t = ge(e) || e, Error(s(306, t, ""));
					}
				}
				return t;
			case 0: return Jc(e, t, t.type, t.pendingProps, n);
			case 1: return r = t.type, i = Tc(r, t.pendingProps), Xc(e, t, r, i, n);
			case 3:
				e: {
					if (De(t, t.stateNode.containerInfo), e === null) throw Error(s(387));
					r = t.pendingProps;
					var a = t.memoizedState;
					i = a.element, vo(e, t), To(t, r, null, n);
					var o = t.memoizedState;
					if (r = o.cache, ba(t, Na, r), r !== a.cache && Ca(t, [Na], n, !0), wo(), r = o.element, a.isDehydrated) {
						if (a = {
							element: r,
							isDehydrated: !1,
							cache: o.cache
						}, t.updateQueue.baseState = a, t.memoizedState = a, t.flags & 256) {
							t = Zc(e, t, r, n);
							break e;
						}
						if (r !== i) {
							i = Gi(Error(s(424)), t), ga(i), t = Zc(e, t, r, n);
							break e;
						}
						for (e = t.stateNode.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, L = lm(e.firstChild), oa = t, R = !0, sa = null, ca = !0, n = ho(t, null, r, n), t.child = n; n;) n.flags = n.flags & -3 | 0x8001000, n = n.sibling;
					} else {
						if (ma(), r === i) {
							t = fl(e, t, n);
							break e;
						}
						Lc(e, t, r, n);
					}
					t = t.child;
				}
				return t;
			case 26: return qc(e, t), e === null ? (n = Nm(t.type, null, t.pendingProps, null)) ? t.memoizedState = n : R || (t.stateNode = fp(t.type, t.pendingProps, Te.current, t)) : t.memoizedState = Nm(t.type, e.memoizedProps, t.pendingProps, e.memoizedState), null;
			case 27: return ke(t), e === null && R && (r = t.stateNode = hm(t.type, t.pendingProps, Te.current), oa = t, ca = !0, i = L, Sp(t.type) ? (um = i, L = lm(r.firstChild)) : L = i), Lc(e, t, t.pendingProps.children, n), qc(e, t), e === null && (t.flags |= 4194304), t.child;
			case 5: return e === null && R && ((i = r = L) && (r = rm(r, t.type, t.pendingProps, ca), r === null ? i = !1 : (t.stateNode = r, oa = t, L = lm(r.firstChild), ca = !1, i = !0)), i || ua(t)), ke(t), i = t.type, a = t.pendingProps, o = e === null ? null : e.memoizedProps, r = a.children, pp(i, a) ? r = null : o !== null && pp(i, o) && (t.flags |= 32), t.memoizedState !== null && (i = ts(e, t, is, null, null, n), sh._currentValue = i), qc(e, t), Lc(e, t, r, n), t.child;
			case 6: return e === null && R && ((e = n = L) && (n = im(n, t.pendingProps, ca), n === null ? e = !1 : (t.stateNode = n, oa = t, L = null, e = !0)), e || ua(t)), null;
			case 13: return tl(e, t, n);
			case 4: return De(t, t.stateNode.containerInfo), r = t.pendingProps, e === null ? t.child = mo(t, null, r, n) : Lc(e, t, r, n), t.child;
			case 11: return Rc(e, t, t.type, t.pendingProps, n);
			case 7: return r = t.pendingProps, qc(e, t), Lc(e, t, r, n), t.child;
			case 8:
			case 12: return Lc(e, t, t.pendingProps.children, n), t.child;
			case 10: return dl(e, t, n);
			case 9: return i = t.type._context, r = t.pendingProps.children, Ea(t), i = Da(i), r = r(i), t.flags |= 1, Lc(e, t, r, n), t.child;
			case 14: return zc(e, t, t.type, t.pendingProps, n);
			case 15: return Bc(e, t, t.type, t.pendingProps, n);
			case 19: return ul(e, t, n);
			case 31: return Kc(e, t, n);
			case 22: return Vc(e, t, n, t.pendingProps);
			case 24: return Ea(t), r = Da(Na), e === null ? (i = Ja(), i === null && (i = G, a = Pa(), i.pooledCache = a, a.refCount++, a !== null && (i.pooledCacheLanes |= n), i = a), t.memoizedState = {
				parent: r,
				cache: i
			}, _o(t), ba(t, Na, i)) : ((e.lanes & n) !== 0 && (vo(e, t), To(t, null, null, n), wo()), i = e.memoizedState, a = t.memoizedState, i.parent === r ? (r = a.cache, ba(t, Na, r), r !== i.cache && Ca(t, [Na], n, !0)) : (i = {
				parent: r,
				cache: r
			}, t.memoizedState = i, t.lanes === 0 && (t.memoizedState = t.updateQueue.baseState = i), ba(t, Na, r))), Lc(e, t, t.pendingProps.children, n), t.child;
			case 30: return t.stateNode === null && (t.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}), r = t.pendingProps, r.name != null && r.name !== "auto" ? t.flags |= e === null ? 18882560 : 18874368 : R && ra(t), e !== null && e.memoizedProps.name !== r.name ? t.flags |= 4194816 : qc(e, t), Lc(e, t, r.children, n), t.child;
			case 29: throw t.pendingProps;
		}
		throw Error(s(156, t.tag));
	}
	function gl(e) {
		e.flags |= 4;
	}
	function _l(e, t, n, r, i) {
		var a;
		if ((a = !!(e.mode & 32)) && (a = n === null ? Jm(t, r) : Jm(t, r) && (r.src !== n.src || r.srcSet !== n.srcSet)), a) {
			if (e.flags |= 16777216, (i & 335544128) === i) {
				if (e.stateNode.complete) e.flags |= 8192;
				else if (Ud()) e.flags |= 8192;
				else throw io = eo, Qa;
			}
		} else e.flags &= -16777217;
	}
	function vl(e, t) {
		if (t.type !== "stylesheet" || t.state.loading & 4) e.flags &= -16777217;
		else if (e.flags |= 16777216, !Ym(t)) {
			if (Ud()) e.flags |= 8192;
			else throw io = eo, Qa;
		}
	}
	function yl(e, t) {
		t !== null && (e.flags |= 4), e.flags & 16384 && (t = e.tag === 22 ? 536870912 : pt(), e.lanes |= t, dd |= t);
	}
	function bl(e, t) {
		if (!R) switch (e.tailMode) {
			case "visible": break;
			case "collapsed":
				for (var n = e.tail, r = null; n !== null;) n.alternate !== null && (r = n), n = n.sibling;
				r === null ? t || e.tail === null ? e.tail = null : e.tail.sibling = null : r.sibling = null;
				break;
			default:
				for (t = e.tail, n = null; t !== null;) t.alternate !== null && (n = t), t = t.sibling;
				n === null ? e.tail = null : n.sibling = null;
		}
	}
	function V(e) {
		var t = e.alternate !== null && e.alternate.child === e.child, n = 0, r = 0;
		if (t) for (var i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags & 0x47f00000, r |= i.flags & 0x47f00000, i.return = e, i = i.sibling;
		else for (i = e.child; i !== null;) n |= i.lanes | i.childLanes, r |= i.subtreeFlags, r |= i.flags, i.return = e, i = i.sibling;
		return e.subtreeFlags |= r, e.childLanes = n, t;
	}
	function xl(e, t, n) {
		var r = t.pendingProps;
		switch (ia(t), t.tag) {
			case 16:
			case 15:
			case 0:
			case 11:
			case 7:
			case 8:
			case 12:
			case 9:
			case 14:
			case 1: return V(t), null;
			case 3: return n = t.stateNode, r = null, e !== null && (r = e.memoizedState.cache), t.memoizedState.cache !== r && (t.flags |= 2048), xa(Na), Oe(), n.pendingContext && (n.context = n.pendingContext, n.pendingContext = null), (e === null || e.child === null) && (pa(t) ? gl(t) : e === null || e.memoizedState.isDehydrated && !(t.flags & 256) || (t.flags |= 1024, ha())), V(t), null;
			case 26:
				var i = t.type, a = t.memoizedState;
				return e === null ? (gl(t), a === null ? (V(t), _l(t, i, null, r, n)) : (V(t), vl(t, a))) : a ? a === e.memoizedState ? (V(t), t.flags &= -16777217) : (gl(t), V(t), vl(t, a)) : (e = e.memoizedProps, e !== r && gl(t), V(t), _l(t, i, e, r, n)), null;
			case 27:
				if (Ae(t), n = Te.current, i = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && gl(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(s(166));
						return V(t), t.subtreeFlags &= -33554433, null;
					}
					e = Ce.current, pa(t) ? da(t, e) : (e = hm(i, r, n), t.stateNode = e, gl(t));
				}
				return V(t), t.subtreeFlags &= -33554433, null;
			case 5:
				if (Ae(t), i = t.type, e !== null && t.stateNode != null) e.memoizedProps !== r && gl(t);
				else {
					if (!r) {
						if (t.stateNode === null) throw Error(s(166));
						return V(t), t.subtreeFlags &= -33554433, null;
					}
					if (a = Ce.current, pa(t)) da(t, a);
					else {
						var o = lp(Te.current);
						switch (a) {
							case 1:
								a = o.createElementNS("http://www.w3.org/2000/svg", i);
								break;
							case 2:
								a = o.createElementNS("http://www.w3.org/1998/Math/MathML", i);
								break;
							default: switch (i) {
								case "svg":
									a = o.createElementNS("http://www.w3.org/2000/svg", i);
									break;
								case "math":
									a = o.createElementNS("http://www.w3.org/1998/Math/MathML", i);
									break;
								case "script":
									a = o.createElement("div"), a.innerHTML = "<script><\/script>", a = a.removeChild(a.firstChild);
									break;
								case "select":
									a = typeof r.is == "string" ? o.createElement("select", { is: r.is }) : o.createElement("select"), r.multiple ? a.multiple = !0 : r.size && (a.size = r.size);
									break;
								default: a = typeof r.is == "string" ? o.createElement(i, { is: r.is }) : o.createElement(i);
							}
						}
						a[Tt] = t, a[Et] = r;
						e: for (o = t.child; o !== null;) {
							if (o.tag === 5 || o.tag === 6) a.appendChild(o.stateNode);
							else if (o.tag !== 4 && o.tag !== 27 && o.child !== null) {
								o.child.return = o, o = o.child;
								continue;
							}
							if (o === t) break;
							for (; o.sibling === null;) {
								if (o.return === null || o.return === t) break e;
								o = o.return;
							}
							o.sibling.return = o.return, o = o.sibling;
						}
						switch (t.stateNode = a, np(a, i, r), i) {
							case "button":
							case "input":
							case "select":
							case "textarea":
								r = !!r.autoFocus;
								break;
							case "img":
								r = !0;
								break;
							default: r = !1;
						}
						r && gl(t);
					}
				}
				return V(t), t.subtreeFlags &= -33554433, _l(t, t.type, e === null ? null : e.memoizedProps, t.pendingProps, n), null;
			case 6:
				if (e && t.stateNode != null) e.memoizedProps !== r && gl(t);
				else {
					if (typeof r != "string" && t.stateNode === null) throw Error(s(166));
					if (e = Te.current, pa(t)) {
						if (e = t.stateNode, n = t.memoizedProps, r = null, i = oa, i !== null) switch (i.tag) {
							case 27:
							case 5: r = i.memoizedProps;
						}
						e[Tt] = t, e = !!(e.nodeValue === n || r !== null && !0 === r.suppressHydrationWarning || ep(e.nodeValue, n)), e || ua(t, !0);
					} else e = lp(e).createTextNode(r), e[Tt] = t, t.stateNode = e;
				}
				return V(t), null;
			case 31:
				if (n = t.memoizedState, e === null || e.memoizedState !== null) {
					if (r = pa(t), n !== null) {
						if (e === null) {
							if (!r) throw Error(s(318));
							if (e = t.memoizedState, e = e === null ? null : e.dehydrated, !e) throw Error(s(557));
							e[Tt] = t;
						} else ma(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						V(t), e = !1;
					} else n = ha(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = n), e = !0;
					if (!e) return t.flags & 256 ? (zo(t), t) : (zo(t), null);
					if (t.flags & 128) throw Error(s(558));
				}
				return V(t), null;
			case 13:
				if (r = t.memoizedState, e === null || e.memoizedState !== null && e.memoizedState.dehydrated !== null) {
					if (i = pa(t), r !== null && r.dehydrated !== null) {
						if (e === null) {
							if (!i) throw Error(s(318));
							if (i = t.memoizedState, i = i === null ? null : i.dehydrated, !i) throw Error(s(317));
							i[Tt] = t;
						} else ma(), !(t.flags & 128) && (t.memoizedState = null), t.flags |= 4;
						V(t), i = !1;
					} else i = ha(), e !== null && e.memoizedState !== null && (e.memoizedState.hydrationErrors = i), i = !0;
					if (!i) return t.flags & 256 ? (zo(t), t) : (zo(t), null);
				}
				return zo(t), t.flags & 128 ? (t.lanes = n, t) : (n = r !== null, e = e !== null && e.memoizedState !== null, n && (r = t.child, i = null, r.alternate !== null && r.alternate.memoizedState !== null && r.alternate.memoizedState.cachePool !== null && (i = r.alternate.memoizedState.cachePool.pool), a = null, r.memoizedState !== null && r.memoizedState.cachePool !== null && (a = r.memoizedState.cachePool.pool), a !== i && (r.flags |= 2048)), n !== e && n && (t.child.flags |= 8192), yl(t, t.updateQueue), V(t), null);
			case 4: return Oe(), e === null && Wf(t.stateNode.containerInfo), t.flags |= 67108864, V(t), null;
			case 10: return xa(t.type), V(t), null;
			case 19:
				if (Ho(t), r = t.memoizedState, r === null) return V(t), null;
				if (i = !!(t.flags & 128), a = r.rendering, a === null) {
					if (i) bl(r, !1);
					else {
						if (Y !== 0 || e !== null && e.flags & 128) for (e = t.child; e !== null;) {
							if (a = Uo(e), a !== null) {
								for (t.flags |= 128, bl(r, !1), e = a.updateQueue, t.updateQueue = e, yl(t, e), t.subtreeFlags = 0, e = n, n = t.child; n !== null;) Ri(n, e), n = n.sibling;
								return Vo(t, Bo.current & 1 | 2), R && ta(t, r.treeForkCount), t.child;
							}
							e = e.sibling;
						}
						r.tail !== null && Ue() > _d && (t.flags |= 128, i = !0, bl(r, !1), t.lanes = 4194304);
					}
				} else {
					if (!i) {
						if (e = Uo(a), e !== null) {
							if (t.flags |= 128, i = !0, e = e.updateQueue, t.updateQueue = e, yl(t, e), bl(r, !0), r.tail === null && r.tailMode !== "collapsed" && r.tailMode !== "visible" && !a.alternate && !R) return V(t), null;
						} else 2 * Ue() - r.renderingStartTime > _d && n !== 536870912 && (t.flags |= 128, i = !0, bl(r, !1), t.lanes = 4194304);
					}
					r.isBackwards ? (a.sibling = t.child, t.child = a) : (e = r.last, e === null ? t.child = a : e.sibling = a, r.last = a);
				}
				if (r.tail !== null) {
					e = r.tail;
					e: {
						for (n = e; n !== null;) {
							if (n.alternate !== null) {
								n = !1;
								break e;
							}
							n = n.sibling;
						}
						n = !0;
					}
					return r.rendering = e, r.tail = e.sibling, r.renderingStartTime = Ue(), e.sibling = null, a = Bo.current, a = i ? a & 1 | 2 : a & 1, r.tailMode === "visible" || r.tailMode === "collapsed" || !n || R ? Vo(t, a) : (n = a, F(No, t), F(Bo, n), Po === null && (Po = t)), R && ta(t, r.treeForkCount), e;
				}
				return V(t), null;
			case 22:
			case 23: return zo(t), Mo(), r = t.memoizedState !== null, e === null ? r && (t.flags |= 8192) : e.memoizedState !== null !== r && (t.flags |= 8192), r ? n & 536870912 && !(t.flags & 128) && (V(t), t.subtreeFlags & 6 && (t.flags |= 8192)) : V(t), n = t.updateQueue, n !== null && yl(t, n.retryQueue), n = null, e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), r = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (r = t.memoizedState.cachePool.pool), r !== n && (t.flags |= 2048), e !== null && Se(qa), null;
			case 24: return n = null, e !== null && (n = e.memoizedState.cache), t.memoizedState.cache !== n && (t.flags |= 2048), xa(Na), V(t), null;
			case 25: return null;
			case 30: return t.flags |= 33554432, V(t), null;
		}
		throw Error(s(156, t.tag));
	}
	function Sl(e, t) {
		switch (ia(t), t.tag) {
			case 1: return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 3: return xa(Na), Oe(), e = t.flags, e & 65536 && !(e & 128) ? (t.flags = e & -65537 | 128, t) : null;
			case 26:
			case 27:
			case 5: return Ae(t), null;
			case 31:
				if (t.memoizedState !== null) {
					if (zo(t), t.alternate === null) throw Error(s(340));
					ma();
				}
				return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 13:
				if (zo(t), e = t.memoizedState, e !== null && e.dehydrated !== null) {
					if (t.alternate === null) throw Error(s(340));
					ma();
				}
				return e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 19: return Ho(t), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, e = t.memoizedState, e !== null && (e.rendering = null, e.tail = null), t.flags |= 4, t) : null;
			case 4: return Oe(), null;
			case 10: return xa(t.type), null;
			case 22:
			case 23: return zo(t), Mo(), e !== null && Se(qa), e = t.flags, e & 65536 ? (t.flags = e & -65537 | 128, t) : null;
			case 24: return xa(Na), null;
			default: return null;
		}
	}
	function Cl(e, t) {
		switch (ia(t), t.tag) {
			case 3:
				xa(Na), Oe();
				break;
			case 26:
			case 27:
			case 5:
				Ae(t);
				break;
			case 4:
				Oe();
				break;
			case 31:
				t.memoizedState !== null && zo(t);
				break;
			case 13:
				zo(t);
				break;
			case 19:
				Ho(t);
				break;
			case 10:
				xa(t.type);
				break;
			case 22:
			case 23:
				zo(t), Mo(), e !== null && Se(qa);
				break;
			case 24: xa(Na);
		}
	}
	function wl(e, t) {
		try {
			var n = t.updateQueue, r = n === null ? null : n.lastEffect;
			if (r !== null) {
				var i = r.next;
				n = i;
				do {
					if ((n.tag & e) === e) {
						r = void 0;
						var a = n.create, o = n.inst;
						r = a(), o.destroy = r;
					}
					n = n.next;
				} while (n !== i);
			}
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function Tl(e, t, n) {
		try {
			var r = t.updateQueue, i = r === null ? null : r.lastEffect;
			if (i !== null) {
				var a = i.next;
				r = a;
				do {
					if ((r.tag & e) === e) {
						var o = r.inst, s = o.destroy;
						if (s !== void 0) {
							o.destroy = void 0, i = t;
							var c = n, l = s;
							try {
								l();
							} catch (e) {
								Z(i, c, e);
							}
						}
					}
					r = r.next;
				} while (r !== a);
			}
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function El(e) {
		var t = e.updateQueue;
		if (t !== null) {
			var n = e.stateNode;
			try {
				Do(t, n);
			} catch (t) {
				Z(e, e.return, t);
			}
		}
	}
	function Dl(e, t, n) {
		n.props = Tc(e.type, e.memoizedProps), n.state = e.memoizedState;
		try {
			n.componentWillUnmount();
		} catch (n) {
			Z(e, t, n);
		}
	}
	function Ol(e, t) {
		try {
			var n = e.ref;
			if (n !== null) {
				switch (e.tag) {
					case 26:
					case 27:
					case 5:
						var r = e.stateNode;
						break;
					case 30:
						var i = e.stateNode, a = bi(e.memoizedProps, i);
						(i.ref === null || i.ref.name !== a) && (i.ref = Pp(a)), r = i.ref;
						break;
					case 7:
						if (e.stateNode === null) {
							var o = new Fp(e);
							h(e.child, !1, Qp, o, void 0, void 0), e.stateNode = o;
						}
						r = e.stateNode;
						break;
					default: r = e.stateNode;
				}
				typeof n == "function" ? e.refCleanup = n(r) : n.current = r;
			}
		} catch (n) {
			Z(e, t, n);
		}
	}
	function kl(e, t) {
		var n = e.ref, r = e.refCleanup;
		if (n !== null) {
			if (typeof r == "function") try {
				r();
			} catch (n) {
				Z(e, t, n);
			} finally {
				e.refCleanup = null, e = e.alternate, e != null && (e.refCleanup = null);
			}
			else if (typeof n == "function") try {
				n(null);
			} catch (n) {
				Z(e, t, n);
			}
			else n.current = null;
		}
	}
	function Al(e, t) {
		if ((e.tag === 5 || e.tag === 27 || e.tag === 6) && e.alternate === null && t !== null) for (var n = 0; n < t.length; n++) em(e.stateNode, t[n]);
	}
	function jl(e) {
		for (var t = e.return; t !== null && (Pl(t) && em(e.stateNode, t.stateNode), !Nl(t));) t = t.return;
	}
	function Ml(e) {
		for (var t = e.return; t !== null && (Pl(t) && tm(e.stateNode, t.stateNode), !Nl(t));) t = t.return;
	}
	function Nl(e) {
		return e.tag === 5 || e.tag === 3 || e.tag === 27;
	}
	function Pl(e) {
		return e && e.tag === 7 && e.stateNode !== null;
	}
	function Fl(e) {
		var t = e.type, n = e.memoizedProps, r = e.stateNode;
		try {
			switch (t) {
				case "button":
				case "input":
				case "select":
				case "textarea":
					n.autoFocus && r.focus();
					break;
				case "img": n.src ? r.src = n.src : n.srcSet && (r.srcset = n.srcSet);
			}
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	function Il(e, t, n) {
		try {
			var r = e.stateNode;
			ip(r, e.type, n, t), r[Et] = t;
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	function Ll(e) {
		return e.tag === 5 || e.tag === 3 || e.tag === 26 || e.tag === 27 && Sp(e.type) || e.tag === 4;
	}
	function Rl(e) {
		e: for (;;) {
			for (; e.sibling === null;) {
				if (e.return === null || Ll(e.return)) return null;
				e = e.return;
			}
			for (e.sibling.return = e.return, e = e.sibling; e.tag !== 5 && e.tag !== 6 && e.tag !== 18;) {
				if (e.tag === 27 && Sp(e.type) || e.flags & 2 || e.child === null || e.tag === 4) continue e;
				e.child.return = e, e = e.child;
			}
			if (!(e.flags & 2)) return e.stateNode;
		}
	}
	function zl(e, t, n, r) {
		var i = e.tag;
		if (i === 5 || i === 6) i = e.stateNode, t ? (n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n).insertBefore(i, t) : (t = n.nodeType === 9 ? n.body : n.nodeName === "HTML" ? n.ownerDocument.body : n, t.appendChild(i), n = n._reactRootContainer, n != null || t.onclick !== null || (t.onclick = xn)), Al(e, r), I = !0;
		else if (i !== 4 && (i === 27 && (Al(e, r), r = null, Sp(e.type) && (n = e.stateNode, t = null)), e = e.child, e !== null)) for (zl(e, t, n, r), e = e.sibling; e !== null;) zl(e, t, n, r), e = e.sibling;
	}
	function Bl(e, t, n, r) {
		var i = e.tag;
		if (i === 5 || i === 6) i = e.stateNode, t ? n.insertBefore(i, t) : n.appendChild(i), Al(e, r), I = !0;
		else if (i !== 4 && (i === 27 && (Al(e, r), r = null, Sp(e.type) && (n = e.stateNode)), e = e.child, e !== null)) for (Bl(e, t, n, r), e = e.sibling; e !== null;) Bl(e, t, n, r), e = e.sibling;
	}
	function Vl(e) {
		var t = e.stateNode, n = e.memoizedProps;
		try {
			for (var r = e.type, i = t.attributes; i.length;) t.removeAttributeNode(i[0]);
			np(t, r, n), t[Tt] = e, t[Et] = n;
		} catch (t) {
			Z(e, e.return, t);
		}
	}
	var Hl = !1, Ul = null;
	function Wl(e) {
		(e.tag === 30 || e.subtreeFlags & 33554432) && (Hl = !0);
	}
	var Gl = null;
	function Kl() {
		var e = Gl;
		return Gl = null, e;
	}
	var ql = 0;
	function Jl(e, t, n, r, i) {
		return ql = 0, Yl(e.child, t, n, r, i);
	}
	function Yl(e, t, n, r, i) {
		for (var a = !1; e !== null;) {
			if (e.tag === 5) {
				var o = e.stateNode;
				if (r !== null) {
					var s = Op(o);
					r.push(s), s.view && (a = !0);
				} else a || Op(o).view && (a = !0);
				Hl = !0, Tp(o, ql === 0 ? t : t + "_" + ql, n), ql++;
			} else e.tag === 22 && e.memoizedState !== null || e.tag === 30 && i || Yl(e.child, t, n, r, i) && (a = !0);
			e = e.sibling;
		}
		return a;
	}
	function Xl(e, t) {
		for (; e !== null;) e.tag === 5 ? Ep(e.stateNode, e.memoizedProps) : e.tag === 22 && e.memoizedState !== null || e.tag === 30 && t || Xl(e.child, t), e = e.sibling;
	}
	function Zl(e) {
		if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
			if ((e.tag !== 22 || e.memoizedState === null) && (Zl(e), e.tag === 30 && e.flags & 18874368 && e.stateNode.paired)) {
				var t = e.memoizedProps;
				if (t.name == null || t.name === "auto") throw Error(s(544));
				var n = t.name;
				t = Si(t.default, t.share), t !== "none" && (Jl(e, n, t, null, !1) || Xl(e.child, !1));
			}
			e = e.sibling;
		}
	}
	function Ql(e, t) {
		if (e.tag === 30) {
			var n = e.stateNode, r = e.memoizedProps, i = bi(r, n), a = Si(r.default, n.paired ? r.share : r.enter);
			a === "none" ? Zl(e) : Jl(e, i, a, null, !1) ? (Zl(e), n.paired || t || Nd(e, r.onEnter)) : Xl(e.child, !1);
		} else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) Ql(e, t), e = e.sibling;
		else Zl(e);
	}
	function $l(e) {
		if (Ul !== null && Ul.size !== 0) {
			var t = Ul;
			if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
				if (e.tag !== 22 || e.memoizedState === null) {
					if (e.tag === 30 && e.flags & 18874368) {
						var n = e.memoizedProps, r = n.name;
						if (r != null && r !== "auto") {
							var i = t.get(r);
							if (i !== void 0) {
								var a = Si(n.default, n.share);
								if (a !== "none" && (Jl(e, r, a, null, !1) ? (a = e.stateNode, i.paired = a, a.paired = i, Nd(e, n.onShare)) : Xl(e.child, !1)), t.delete(r), t.size === 0) break;
							}
						}
					}
					$l(e);
				}
				e = e.sibling;
			}
		}
	}
	function eu(e) {
		if (e.tag === 30) {
			var t = e.memoizedProps, n = bi(t, e.stateNode), r = Ul === null ? void 0 : Ul.get(n), i = Si(t.default, r === void 0 ? t.exit : t.share);
			i !== "none" && (Jl(e, n, i, null, !1) ? r === void 0 ? Nd(e, t.onExit) : (i = e.stateNode, r.paired = i, i.paired = r, Ul.delete(n), Nd(e, t.onShare)) : Xl(e.child, !1)), Ul !== null && $l(e);
		} else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) eu(e), e = e.sibling;
		else Ul !== null && $l(e);
	}
	function tu(e) {
		for (e = e.child; e !== null;) {
			if (e.tag === 30) {
				var t = e.memoizedProps, n = bi(t, e.stateNode);
				t = Si(t.default, t.update), e.flags &= -5, t !== "none" && Jl(e, n, t, e.memoizedState = [], !1);
			} else e.subtreeFlags & 33554432 && tu(e);
			e = e.sibling;
		}
	}
	function nu(e) {
		if (e.subtreeFlags & 18874368) for (e = e.child; e !== null;) {
			if (e.tag !== 22 || e.memoizedState === null) {
				if (e.tag === 30 && e.flags & 18874368) {
					var t = e.stateNode;
					t.paired !== null && (t.paired = null, Xl(e.child, !1));
				}
				nu(e);
			}
			e = e.sibling;
		}
	}
	function ru(e) {
		if (e.tag === 30) e.stateNode.paired = null, Xl(e.child, !1), nu(e);
		else if (e.subtreeFlags & 33554432) for (e = e.child; e !== null;) ru(e), e = e.sibling;
		else nu(e);
	}
	function iu(e) {
		for (e = e.child; e !== null;) e.tag === 30 ? Xl(e.child, !1) : e.subtreeFlags & 33554432 && iu(e), e = e.sibling;
	}
	function au(e, t, n, r, i, a, o) {
		for (var s = !1; t !== null;) {
			if (t.tag === 5) {
				var c = t.stateNode;
				if (a !== null && ql < a.length) {
					var l = a[ql], u = Op(c);
					(l.view || u.view) && (s = !0);
					var d;
					if (d = !(e.flags & 4)) {
						if (u.clip) d = !0;
						else {
							d = l.rect;
							var f = u.rect;
							d = d.y !== f.y || d.x !== f.x || d.height !== f.height || d.width !== f.width;
						}
					}
					d && (e.flags |= 4), u.abs ? u = !l.abs : (l = l.rect, u = u.rect, u = l.height !== u.height || l.width !== u.width), u && (e.flags |= 32);
				} else e.flags |= 32;
				e.flags & 4 && Tp(c, ql === 0 ? n : n + "_" + ql, i), s && e.flags & 4 || (Gl === null && (Gl = []), Gl.push(c, ql === 0 ? r : r + "_" + ql, t.memoizedProps)), ql++;
			} else (t.tag !== 22 || t.memoizedState === null) && (t.tag === 30 && o ? e.flags |= t.flags & 32 : au(e, t.child, n, r, i, a, o) && (s = !0));
			t = t.sibling;
		}
		return s;
	}
	function ou(e, t) {
		for (e = e.child; e !== null;) {
			if (e.tag === 30) {
				var n = e.memoizedProps, r = e.stateNode, i = bi(n, r), a = Si(n.default, n.update);
				if (t) {
					r = r.clones;
					var o = r === null ? null : r.map(kp);
				} else o = e.memoizedState, e.memoizedState = null;
				r = e;
				var s = e.child;
				ql = 0, i = au(r, s, i, i, a, o, !1), e.flags & 4 && i && (t || Nd(e, n.onUpdate));
			} else e.subtreeFlags & 33554432 && ou(e, t);
			e = e.sibling;
		}
	}
	var su = !1, H = !1, cu = !1, lu = !1, uu = typeof WeakSet == "function" ? WeakSet : Set, du = null, fu = !1, pu = !1, mu = !1, hu = !1;
	function gu(e, t, n) {
		if (e = e.containerInfo, sp = gh, e = Xr(e), Zr(e)) {
			if ("selectionStart" in e) var r = {
				start: e.selectionStart,
				end: e.selectionEnd
			};
			else e: {
				r = (r = e.ownerDocument) && r.defaultView || window;
				var i = r.getSelection && r.getSelection();
				if (i && i.rangeCount !== 0) {
					r = i.anchorNode;
					var a = i.anchorOffset, o = i.focusNode;
					i = i.focusOffset;
					try {
						r.nodeType, o.nodeType;
					} catch {
						r = null;
						break e;
					}
					var s = 0, c = -1, l = -1, u = 0, d = 0, f = e, p = null;
					t: for (;;) {
						for (var m; f !== r || a !== 0 && f.nodeType !== 3 || (c = s + a), f !== o || i !== 0 && f.nodeType !== 3 || (l = s + i), f.nodeType === 3 && (s += f.nodeValue.length), (m = f.firstChild) !== null;) p = f, f = m;
						for (;;) {
							if (f === e) break t;
							if (p === r && ++u === a && (c = s), p === o && ++d === i && (l = s), (m = f.nextSibling) !== null) break;
							f = p, p = f.parentNode;
						}
						f = m;
					}
					r = c === -1 || l === -1 ? null : {
						start: c,
						end: l
					};
				} else r = null;
			}
			r ||= {
				start: 0,
				end: 0
			};
		} else r = null;
		for (cp = {
			focusedElem: e,
			selectionRange: r
		}, gh = !1, n = (n & 335544064) === n, du = t, t = n ? 9270 : 1024; du !== null;) {
			if (e = du, n && (r = e.deletions, r !== null)) for (a = 0; a < r.length; a++) n && eu(r[a]);
			if (e.alternate === null && e.flags & 2) n && Wl(e), _u(n);
			else {
				if (e.tag === 22) {
					if (r = e.alternate, e.memoizedState !== null) {
						r !== null && r.memoizedState === null && n && eu(r), _u(n);
						continue;
					}
					if (r !== null && r.memoizedState !== null) {
						n && Wl(e), _u(n);
						continue;
					}
				}
				r = e.child, (e.subtreeFlags & t) !== 0 && r !== null ? (r.return = e, du = r) : (n && tu(e), _u(n));
			}
		}
		Ul = null;
	}
	function _u(e) {
		for (; du !== null;) {
			var t = du, n = e, r = t.alternate, i = t.flags;
			switch (t.tag) {
				case 0:
				case 11:
				case 15: break;
				case 1:
					if (i & 1024 && r !== null) {
						n = void 0, i = r.memoizedProps, r = r.memoizedState;
						var a = t.stateNode;
						try {
							var o = Tc(t.type, i);
							n = a.getSnapshotBeforeUpdate(o, r), a.__reactInternalSnapshotBeforeUpdate = n;
						} catch (e) {
							Z(t, t.return, e);
						}
					}
					break;
				case 3:
					if (i & 1024) {
						if (r = t.stateNode.containerInfo, n = r.nodeType, n === 9) nm(r);
						else if (n === 1) switch (r.nodeName) {
							case "HEAD":
							case "HTML":
							case "BODY":
								nm(r);
								break;
							default: r.textContent = "";
						}
					}
					break;
				case 5:
				case 26:
				case 27:
				case 6:
				case 4:
				case 17: break;
				case 30:
					n && r !== null && (n = bi(r.memoizedProps, r.stateNode), i = t.memoizedProps, i = Si(i.default, i.update), i !== "none" && Jl(r, n, i, r.memoizedState = [], !0));
					break;
				default: if (i & 1024) throw Error(s(163));
			}
			if (r = t.sibling, r !== null) {
				r.return = t.return, du = r;
				break;
			}
			du = t.return;
		}
	}
	function vu(e, t, n) {
		var r = n.flags;
		switch (n.tag) {
			case 0:
			case 11:
			case 15:
				Lu(e, n), r & 4 && wl(5, n);
				break;
			case 1:
				if (Lu(e, n), r & 4) {
					if (e = n.stateNode, t === null) try {
						e.componentDidMount();
					} catch (e) {
						Z(n, n.return, e);
					}
					else {
						var i = Tc(n.type, t.memoizedProps);
						t = t.memoizedState;
						try {
							e.componentDidUpdate(i, t, e.__reactInternalSnapshotBeforeUpdate);
						} catch (e) {
							Z(n, n.return, e);
						}
					}
				}
				r & 64 && El(n), r & 512 && Ol(n, n.return);
				break;
			case 3:
				if (Lu(e, n), r & 64 && (e = n.updateQueue, e !== null)) {
					if (t = null, n.child !== null) switch (n.child.tag) {
						case 27:
						case 5:
						case 1: t = n.child.stateNode;
					}
					try {
						Do(e, t);
					} catch (e) {
						Z(n, n.return, e);
					}
				}
				break;
			case 27: t === null && r & 4 && Vl(n);
			case 26:
			case 5:
				Lu(e, n), t === null && r & 4 && Fl(n), r & 512 && Ol(n, n.return);
				break;
			case 12:
				Lu(e, n);
				break;
			case 31:
				Lu(e, n), r & 4 && Eu(e, n);
				break;
			case 13:
				Lu(e, n), r & 4 && Du(e, n), r & 64 && (e = n.memoizedState, e !== null && (e = e.dehydrated, e !== null && (n = _f.bind(null, n), cm(e, n))));
				break;
			case 22:
				if (r = n.memoizedState !== null || su, !r) {
					var a = t !== null && t.memoizedState !== null || H;
					t = su, i = H, su = r, (H = a) && !i ? (r = 2, n.subtreeFlags & 8772 && (r |= 1), zu(e, n, r)) : Lu(e, n), su = t, H = i;
				}
				break;
			case 30:
				Lu(e, n), r & 512 && Ol(n, n.return);
				break;
			case 7: r & 512 && Ol(n, n.return);
			default: Lu(e, n);
		}
	}
	function yu(e, t) {
		for (e = e.child; e !== null;) bu(e, t), e = e.sibling;
	}
	function bu(e, t) {
		switch (e.tag) {
			case 5:
			case 26:
				try {
					var n = e.stateNode;
					if (t) {
						var r = n.style;
						typeof r.setProperty == "function" ? r.setProperty("display", "none", "important") : r.display = "none";
					} else {
						var i = e.stateNode, a = e.memoizedProps.style, o = a != null && a.hasOwnProperty("display") ? a.display : null;
						i.style.display = o == null || typeof o == "boolean" ? "" : ("" + o).trim();
					}
				} catch (t) {
					Z(e, e.return, t);
				}
				xu(e, t);
				break;
			case 6:
				try {
					e.stateNode.nodeValue = t ? "" : e.memoizedProps, I = !0;
				} catch (t) {
					Z(e, e.return, t);
				}
				break;
			case 18:
				try {
					var s = e.stateNode;
					t ? wp(s, !0) : wp(e.stateNode, !1);
				} catch (t) {
					Z(e, e.return, t);
				}
				break;
			case 22:
			case 23:
				e.memoizedState === null && yu(e, t);
				break;
			default: yu(e, t);
		}
	}
	function xu(e, t) {
		if (e.subtreeFlags & 67108864) for (e = e.child; e !== null;) {
			e: {
				var n = e, r = t;
				switch (n.tag) {
					case 4:
						bu(n, r);
						break e;
					case 22:
						n.memoizedState === null && xu(n, r);
						break e;
					default: xu(n, r);
				}
			}
			e = e.sibling;
		}
	}
	function Su(e) {
		var t = e.alternate;
		t !== null && (e.alternate = null, Su(t)), e.child = null, e.deletions = null, e.sibling = null, e.tag === 5 && (t = e.stateNode, t !== null && Pt(t)), e.stateNode = null, e.return = null, e.dependencies = null, e.memoizedProps = null, e.memoizedState = null, e.pendingProps = null, e.stateNode = null, e.updateQueue = null;
	}
	var U = null, Cu = !1;
	function wu(e, t, n) {
		for (n = n.child; n !== null;) Tu(e, t, n), n = n.sibling;
	}
	function Tu(e, t, n) {
		if ($e && typeof $e.onCommitFiberUnmount == "function") try {
			$e.onCommitFiberUnmount(Qe, n);
		} catch {}
		switch (n.tag) {
			case 26:
				H || kl(n, t), wu(e, t, n), n.memoizedState ? n.memoizedState.count-- : n.stateNode && !H && (n = n.stateNode, n.parentNode.removeChild(n));
				break;
			case 27:
				H || kl(n, t), Ml(n);
				var r = U, i = Cu;
				Sp(n.type) && (U = n.stateNode, Cu = !1), wu(e, t, n), gm(n.stateNode, n.type, n.memoizedProps), U = r, Cu = i;
				break;
			case 5: H || kl(n, t), Ml(n);
			case 6:
				if (n.tag === 6 && Ml(n), r = U, i = Cu, U = null, wu(e, t, n), U = r, Cu = i, U !== null) {
					if (Cu) try {
						(U.nodeType === 9 ? U.body : U.nodeName === "HTML" ? U.ownerDocument.body : U).removeChild(n.stateNode), I = !0;
					} catch (e) {
						Z(n, t, e);
					}
					else try {
						U.removeChild(n.stateNode), I = !0;
					} catch (e) {
						Z(n, t, e);
					}
				}
				break;
			case 18:
				U !== null && (Cu ? (e = U, Cp(e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, n.stateNode), Hh(e)) : Cp(U, n.stateNode));
				break;
			case 4:
				r = U, i = Cu, U = n.stateNode.containerInfo, Cu = !0, wu(e, t, n), U = r, Cu = i;
				break;
			case 0:
			case 11:
			case 14:
			case 15:
				Tl(2, n, t), H || Tl(4, n, t), wu(e, t, n);
				break;
			case 1:
				H || (kl(n, t), r = n.stateNode, typeof r.componentWillUnmount == "function" && Dl(n, t, r)), wu(e, t, n);
				break;
			case 21:
				wu(e, t, n);
				break;
			case 22:
				H = (r = H) || n.memoizedState !== null, wu(e, t, n), H = r;
				break;
			case 30:
				kl(n, t), wu(e, t, n);
				break;
			case 7:
				H || kl(n, t), wu(e, t, n);
				break;
			default: wu(e, t, n);
		}
	}
	function Eu(e, t) {
		if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null))) {
			e = e.dehydrated;
			try {
				Hh(e);
			} catch (e) {
				Z(t, t.return, e);
			}
		}
	}
	function Du(e, t) {
		if (t.memoizedState === null && (e = t.alternate, e !== null && (e = e.memoizedState, e !== null && (e = e.dehydrated, e !== null)))) try {
			Hh(e);
		} catch (e) {
			Z(t, t.return, e);
		}
	}
	function Ou(e) {
		switch (e.tag) {
			case 31:
			case 13:
			case 19:
				var t = e.stateNode;
				return t === null && (t = e.stateNode = new uu()), t;
			case 22: return e = e.stateNode, t = e._retryCache, t === null && (t = e._retryCache = new uu()), t;
			default: throw Error(s(435, e.tag));
		}
	}
	function ku(e, t) {
		var n = Ou(e);
		t.forEach(function(t) {
			if (!n.has(t)) {
				n.add(t);
				var r = vf.bind(null, e, t);
				t.then(r, r);
			}
		});
	}
	function Au(e, t, n) {
		var r = t.deletions;
		if (r !== null) for (var i = 0; i < r.length; i++) {
			var a = r[i], o = e, c = t, l = c;
			e: for (; l !== null;) {
				switch (l.tag) {
					case 27:
						if (Sp(l.type)) {
							U = l.stateNode, Cu = !1;
							break e;
						}
						break;
					case 5:
						U = l.stateNode, Cu = !1;
						break e;
					case 3:
					case 4:
						U = l.stateNode.containerInfo, Cu = !0;
						break e;
				}
				l = l.return;
			}
			if (U === null) throw Error(s(160));
			Tu(o, c, a), U = null, Cu = !1, o = a.alternate, o !== null && (o.return = null), a.return = null;
		}
		if (t.subtreeFlags & 13886) for (t = t.child; t !== null;) Mu(t, e, n), t = t.sibling;
	}
	var ju = null;
	function Mu(e, t, n) {
		var r = e.alternate, i = e.flags;
		switch (e.tag) {
			case 0:
			case 11:
			case 14:
			case 15:
				if (i & 4 && (r = e.updateQueue, r = r === null ? null : r.events, r !== null)) for (var a = 0; a < r.length; a++) {
					var o = r[a];
					o.ref.impl = o.nextImpl;
				}
				Au(t, e, n), Nu(e), i & 4 && (Tl(3, e, e.return), wl(3, e), Tl(5, e, e.return));
				break;
			case 1:
				Au(t, e, n), Nu(e), i & 512 && (H || r === null || kl(r, r.return)), i & 64 && su && (e = e.updateQueue, e !== null && (t = e.callbacks, t !== null && (n = e.shared.hiddenCallbacks, e.shared.hiddenCallbacks = n === null ? t : n.concat(t))));
				break;
			case 26:
				if (a = ju, Au(t, e, n), Nu(e), i & 512 && (H || r === null || kl(r, r.return)), i & 4) {
					if (i = r === null ? null : r.memoizedState, n = e.memoizedState, r === null) {
						if (n === null) {
							if (e.stateNode === null) {
								if (su) e.stateNode = fp(e.type, e.memoizedProps, t.containerInfo, e);
								else {
									e: {
										t = e.type, n = e.memoizedProps, i = a.ownerDocument || a;
										t: switch (t) {
											case "title":
												r = i.getElementsByTagName("title")[0], (!r || r[Mt] || r[Tt] || r.namespaceURI === "http://www.w3.org/2000/svg" || r.hasAttribute("itemprop")) && (r = i.createElement(t), i.head.insertBefore(r, i.querySelector("head > title"))), np(r, t, n), r[Tt] = e, zt(r), t = r;
												break e;
											case "link":
												if (a = Gm("link", "href", i).get(t + (n.href || ""))) {
													for (o = 0; o < a.length; o++) if (r = a[o], r.getAttribute("href") === (n.href == null || n.href === "" ? null : n.href) && r.getAttribute("rel") === (n.rel == null ? null : n.rel) && r.getAttribute("title") === (n.title == null ? null : n.title) && r.getAttribute("crossorigin") === (n.crossOrigin == null ? null : n.crossOrigin)) {
														a.splice(o, 1);
														break t;
													}
												}
												r = i.createElement(t), np(r, t, n), i.head.appendChild(r);
												break;
											case "meta":
												if (a = Gm("meta", "content", i).get(t + (n.content || ""))) {
													for (o = 0; o < a.length; o++) if (r = a[o], r.getAttribute("content") === (n.content == null ? null : "" + n.content) && r.getAttribute("name") === (n.name == null ? null : n.name) && r.getAttribute("property") === (n.property == null ? null : n.property) && r.getAttribute("http-equiv") === (n.httpEquiv == null ? null : n.httpEquiv) && r.getAttribute("charset") === (n.charSet == null ? null : n.charSet)) {
														a.splice(o, 1);
														break t;
													}
												}
												r = i.createElement(t), np(r, t, n), i.head.appendChild(r);
												break;
											default: throw Error(s(468, t));
										}
										r[Tt] = e, zt(r), t = r;
									}
									e.stateNode = t;
								}
							} else su || Km(a, e.type, e.stateNode);
						} else e.stateNode = Bm(a, n, e.memoizedProps);
					} else i === n ? n === null && e.stateNode !== null && Il(e, e.memoizedProps, r.memoizedProps) : (i === null ? (t = r.stateNode, t === null || H || t.parentNode.removeChild(t)) : i.count--, n === null ? su || Km(a, e.type, e.stateNode) : Bm(a, n, e.memoizedProps));
				}
				break;
			case 27:
				Au(t, e, n), Nu(e), i & 512 && (H || r === null || kl(r, r.return)), r !== null && i & 4 && Il(e, e.memoizedProps, r.memoizedProps);
				break;
			case 5:
				if (a = cu, cu = !1, Au(t, e, n), cu = a, Nu(e), i & 512 && (H || r === null || kl(r, r.return)), e.flags & 32) {
					t = e.stateNode;
					try {
						pn(t, ""), I = !0;
					} catch (t) {
						Z(e, e.return, t);
					}
				}
				i & 4 && e.stateNode != null && (t = e.memoizedProps, Il(e, t, r === null ? t : r.memoizedProps)), i & 1024 && (lu = !0);
				break;
			case 6:
				if (Au(t, e, n), Nu(e), i & 4) {
					if (e.stateNode === null) throw Error(s(162));
					t = e.memoizedProps, n = e.stateNode;
					try {
						n.nodeValue = t, I = !0;
					} catch (t) {
						Z(e, e.return, t);
					}
				}
				break;
			case 3:
				if (I = !1, Wm = null, a = ju, ju = bm(t.containerInfo), Au(t, e, n), ju = a, Nu(e), i & 4 && r !== null && r.memoizedState.isDehydrated) try {
					Hh(t.containerInfo);
				} catch (t) {
					Z(e, e.return, t);
				}
				lu && (lu = !1, Pu(e)), I = !1;
				break;
			case 4:
				i = cu, cu = su, r = Yt(), a = ju, ju = bm(e.stateNode.containerInfo), Au(t, e, n), Nu(e), ju = a, I && pu && (mu = !0), I = r, cu = i;
				break;
			case 12:
				Au(t, e, n), Nu(e);
				break;
			case 31:
				Au(t, e, n), Nu(e), i & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, ku(e, t)));
				break;
			case 13:
				Au(t, e, n), Nu(e), e.child.flags & 8192 && e.memoizedState !== null != (r !== null && r.memoizedState !== null) && (hd = Ue()), i & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, ku(e, t)));
				break;
			case 22:
				a = e.memoizedState !== null, o = r !== null && r.memoizedState !== null;
				var c = su, l = H, u = cu;
				su = c || a, cu = u || a, H = l || o, Au(t, e, n), H = l, cu = u, su = c, Nu(e), i & 8192 && (t = e.stateNode, t._visibility = a ? t._visibility & -2 : t._visibility | 1, !a || r === null || o || su || H || (t = o || H, n = su, r = H, su = a || su, H = t, Ru(e, 2), su = n, H = r), !a && cu || yu(e, a)), i & 4 && (t = e.updateQueue, t !== null && (n = t.retryQueue, n !== null && (t.retryQueue = null, ku(e, n))));
				break;
			case 19:
				Au(t, e, n), Nu(e), i & 4 && (t = e.updateQueue, t !== null && (e.updateQueue = null, ku(e, t)));
				break;
			case 30:
				i & 512 && (H || r === null || kl(r, r.return)), i = Yt(), a = pu, o = (n & 335544064) === n, c = e.memoizedProps, pu = o && Si(c.default, c.update) !== "none", Au(t, e, n), Nu(e), o && r !== null && I && (e.flags |= 4), pu = a, I = i;
				break;
			case 21: break;
			case 7: i & 512 && (H || r === null || kl(r, r.return)), r && r.stateNode !== null && (r.stateNode._fragmentFiber = e);
			default: Au(t, e, n), Nu(e);
		}
	}
	function Nu(e) {
		var t = e.flags;
		if (t & 2) {
			try {
				for (var n, r = e.return; r !== null;) {
					if (Ll(r)) {
						n = r;
						break;
					}
					r = r.return;
				}
				r = null;
				for (var i = e.return; i !== null;) {
					if (Pl(i)) {
						var a = i.stateNode;
						r === null ? r = [a] : r.push(a);
					}
					if (Nl(i)) break;
					i = i.return;
				}
				var o = r;
				if (n == null) throw Error(s(160));
				switch (n.tag) {
					case 27:
						var c = n.stateNode;
						Bl(e, Rl(e), c, o);
						break;
					case 5:
						var l = n.stateNode;
						n.flags & 32 && (pn(l, ""), n.flags &= -33), Bl(e, Rl(e), l, o);
						break;
					case 3:
					case 4:
						var u = n.stateNode.containerInfo;
						zl(e, Rl(e), u, o);
						break;
					default: throw Error(s(161));
				}
			} catch (t) {
				Z(e, e.return, t);
			}
			e.flags &= -3;
		}
		t & 4096 && (e.flags &= -4097);
	}
	function Pu(e) {
		if (e.subtreeFlags & 1024) for (e = e.child; e !== null;) {
			var t = e;
			Pu(t), t.tag === 5 && t.flags & 1024 && (t = t.stateNode, gh = !0, t.reset(), gh = !1), e = e.sibling;
		}
	}
	function Fu(e, t) {
		if (t.subtreeFlags & 9270) for (t = t.child; t !== null;) Iu(t, e), t = t.sibling;
		else ou(t, !1);
	}
	function Iu(e, t) {
		var n = e.alternate;
		if (n === null) Ql(e, !1);
		else switch (e.tag) {
			case 3:
				if (hu = fu = !1, Kl(), Fu(t, e), !fu && !mu) {
					if (e = Gl, e !== null) for (var r = 0; r < e.length; r += 3) {
						n = e[r];
						var i = e[r + 1];
						Ep(n, e[r + 2]), n = n.ownerDocument.documentElement, n !== null && n.animate({
							opacity: [0, 0],
							pointerEvents: ["none", "none"]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition-group(" + i + ")"
						});
					}
					e = t.containerInfo, e = e.nodeType === 9 ? e.documentElement : e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "" && (e.style.viewTransitionName = "none", e.animate({
						opacity: [0, 0],
						pointerEvents: ["none", "none"]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition-group(root)"
					}), e.animate({
						width: [0, 0],
						height: [0, 0]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition"
					})), hu = !0;
				}
				Gl = null;
				break;
			case 5:
				Fu(t, e);
				break;
			case 4:
				r = fu, fu = !1, Fu(t, e), fu && (mu = !0), fu = r;
				break;
			case 22:
				e.memoizedState === null && (n.memoizedState === null ? Fu(t, e) : Ql(e, !1));
				break;
			case 30:
				r = fu, i = Kl(), fu = !1, Fu(t, e), fu && (e.flags |= 4);
				var a = e.memoizedProps, o = e.stateNode;
				t = bi(a, o), o = bi(n.memoizedProps, o);
				var s = Si(a.default, a.update);
				s === "none" ? t = !1 : (a = n.memoizedState, n.memoizedState = null, n = e.child, ql = 0, t = au(e, n, t, o, s, a, !0), ql !== (a === null ? 0 : a.length) && (e.flags |= 32)), e.flags & 4 && t ? (Nd(e, e.memoizedProps.onUpdate), Gl = i) : i !== null && (i.push.apply(i, Gl), Gl = i), fu = e.flags & 32 ? !0 : r;
				break;
			default: Fu(t, e);
		}
	}
	function Lu(e, t) {
		if (t.subtreeFlags & 8772) for (t = t.child; t !== null;) vu(e, t.alternate, t), t = t.sibling;
	}
	function Ru(e, t) {
		for (e = e.child; e !== null;) {
			var n = e, r = t;
			switch (n.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					Tl(4, n, n.return), Ru(n, r);
					break;
				case 1:
					kl(n, n.return);
					var i = n.stateNode;
					typeof i.componentWillUnmount == "function" && Dl(n, n.return, i), Ru(n, r);
					break;
				case 27: r & 2 && gm(n.stateNode, n.type, n.memoizedProps);
				case 5:
					kl(n, n.return), n.tag !== 5 && n.tag !== 27 || Ml(n), Ru(n, r);
					break;
				case 6:
					Ml(n);
					break;
				case 26:
					kl(n, n.return), i = n.stateNode, n.memoizedState !== null || i === null || H || i.parentNode.removeChild(i), Ru(n, r);
					break;
				case 22:
					n.memoizedState === null && Ru(n, r);
					break;
				case 30:
					kl(n, n.return), Ru(n, r);
					break;
				case 7: kl(n, n.return);
				default: Ru(n, r);
			}
			e = e.sibling;
		}
	}
	function zu(e, t, n) {
		for (n = t.subtreeFlags & 8772 ? n : n & -2, t = t.child; t !== null;) {
			var r = t.alternate, i = e, a = t, o = a.flags, s = !!(n & 1);
			switch (a.tag) {
				case 0:
				case 11:
				case 15:
					zu(i, a, n), wl(4, a);
					break;
				case 1:
					if (zu(i, a, n), r = a, i = r.stateNode, typeof i.componentDidMount == "function") try {
						i.componentDidMount();
					} catch (e) {
						Z(r, r.return, e);
					}
					if (r = a, i = r.updateQueue, i !== null) {
						var c = r.stateNode;
						try {
							var l = i.shared.hiddenCallbacks;
							if (l !== null) for (i.shared.hiddenCallbacks = null, i = 0; i < l.length; i++) Eo(l[i], c);
						} catch (e) {
							Z(r, r.return, e);
						}
					}
					s && o & 64 && El(a), Ol(a, a.return);
					break;
				case 27: n & 2 && Vl(a);
				case 5:
					a.tag !== 5 && a.tag !== 27 || jl(a), zu(i, a, n), s && r === null && o & 4 && Fl(a), Ol(a, a.return);
					break;
				case 6:
					jl(a);
					break;
				case 26:
					c = a.stateNode, a.memoizedState !== null || c === null || su || Km(bm(c.ownerDocument), a.type, c), zu(i, a, n), s && r === null && o & 4 && Fl(a), Ol(a, a.return);
					break;
				case 12:
					zu(i, a, n);
					break;
				case 31:
					zu(i, a, n), s && o & 4 && Eu(i, a);
					break;
				case 13:
					zu(i, a, n), s && o & 4 && Du(i, a);
					break;
				case 22:
					a.memoizedState === null && zu(i, a, n), Ol(a, a.return);
					break;
				case 30:
					zu(i, a, n), Ol(a, a.return);
					break;
				case 7: Ol(a, a.return);
				default: zu(i, a, n);
			}
			t = t.sibling;
		}
	}
	function Bu(e, t) {
		var n = null;
		e !== null && e.memoizedState !== null && e.memoizedState.cachePool !== null && (n = e.memoizedState.cachePool.pool), e = null, t.memoizedState !== null && t.memoizedState.cachePool !== null && (e = t.memoizedState.cachePool.pool), e !== n && (e != null && e.refCount++, n != null && Fa(n));
	}
	function Vu(e, t) {
		e = null, t.alternate !== null && (e = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== e && (t.refCount++, e != null && Fa(e));
	}
	function Hu(e, t, n, r) {
		var i = (n & 335544064) === n;
		if (t.subtreeFlags & (i ? 10262 : 10256)) for (t = t.child; t !== null;) Uu(e, t, n, r), t = t.sibling;
		else i && iu(t);
	}
	function Uu(e, t, n, r) {
		var i = (n & 335544064) === n;
		i && t.alternate === null && t.return !== null && t.return.alternate !== null && ru(t);
		var a = t.flags;
		switch (t.tag) {
			case 0:
			case 11:
			case 15:
				Hu(e, t, n, r), a & 2048 && wl(9, t);
				break;
			case 1:
				Hu(e, t, n, r);
				break;
			case 3:
				Hu(e, t, n, r), i && hu && (e = e.containerInfo, e = e.nodeType === 9 ? e.body : e.nodeName === "HTML" ? e.ownerDocument.body : e, e.style.viewTransitionName === "root" && (e.style.viewTransitionName = ""), e = e.ownerDocument.documentElement, e !== null && e.style.viewTransitionName === "none" && (e.style.viewTransitionName = "")), a & 2048 && (a = null, t.alternate !== null && (a = t.alternate.memoizedState.cache), t = t.memoizedState.cache, t !== a && (t.refCount++, a != null && Fa(a)));
				break;
			case 12:
				if (a & 2048) {
					Hu(e, t, n, r), a = t.stateNode;
					try {
						var o = t.memoizedProps, s = o.id, c = o.onPostCommit;
						typeof c == "function" && c(s, t.alternate === null ? "mount" : "update", a.passiveEffectDuration, -0);
					} catch (e) {
						Z(t, t.return, e);
					}
				} else Hu(e, t, n, r);
				break;
			case 31:
			case 13:
				Hu(e, t, n, r);
				break;
			case 23: break;
			case 22:
				o = t.stateNode, s = t.alternate, t.memoizedState === null ? (i && s !== null && s.memoizedState !== null && ru(t), o._visibility & 2 ? Hu(e, t, n, r) : (o._visibility |= 2, Wu(e, t, n, r, !!(t.subtreeFlags & 10256) || !1))) : (i && s !== null && s.memoizedState === null && ru(s), o._visibility & 2 ? Hu(e, t, n, r) : Gu(e, t)), a & 2048 && Bu(s, t);
				break;
			case 24:
				Hu(e, t, n, r), a & 2048 && Vu(t.alternate, t);
				break;
			case 30:
				i && (a = t.alternate, a !== null && (Xl(a.child, !0), Xl(t.child, !0))), Hu(e, t, n, r);
				break;
			default: Hu(e, t, n, r);
		}
	}
	function Wu(e, t, n, r, i) {
		for (i &&= !!(t.subtreeFlags & 10256) || !1, t = t.child; t !== null;) {
			var a = e, o = t, s = n, c = r, l = o.flags;
			switch (o.tag) {
				case 0:
				case 11:
				case 15:
					Wu(a, o, s, c, i), wl(8, o);
					break;
				case 23: break;
				case 22:
					var u = o.stateNode;
					o.memoizedState === null ? (u._visibility |= 2, Wu(a, o, s, c, i)) : u._visibility & 2 ? Wu(a, o, s, c, i) : Gu(a, o), i && l & 2048 && Bu(o.alternate, o);
					break;
				case 24:
					Wu(a, o, s, c, i), i && l & 2048 && Vu(o.alternate, o);
					break;
				default: Wu(a, o, s, c, i);
			}
			t = t.sibling;
		}
	}
	function Gu(e, t) {
		if (t.subtreeFlags & 10256) for (t = t.child; t !== null;) {
			var n = e, r = t, i = r.flags;
			switch (r.tag) {
				case 22:
					Gu(n, r), i & 2048 && Bu(r.alternate, r);
					break;
				case 24:
					Gu(n, r), i & 2048 && Vu(r.alternate, r);
					break;
				default: Gu(n, r);
			}
			t = t.sibling;
		}
	}
	var Ku = 8192;
	function qu(e, t, n) {
		if (e.subtreeFlags & Ku) for (e = e.child; e !== null;) Ju(e, t, n), e = e.sibling;
	}
	function Ju(e, t, n) {
		switch (e.tag) {
			case 26:
				qu(e, t, n), e.flags & Ku && (e.memoizedState === null ? (e = e.stateNode, (t & 335544128) === t && Zm(n, e)) : Qm(n, ju, e.memoizedState, e.memoizedProps));
				break;
			case 5:
				qu(e, t, n), e.flags & Ku && (e = e.stateNode, (t & 335544128) === t && Zm(n, e));
				break;
			case 3:
			case 4:
				var r = ju;
				ju = bm(e.stateNode.containerInfo), qu(e, t, n), ju = r;
				break;
			case 22:
				e.memoizedState === null && (r = e.alternate, r !== null && r.memoizedState !== null ? (r = Ku, Ku = 16777216, qu(e, t, n), Ku = r) : qu(e, t, n));
				break;
			case 30:
				if ((e.flags & Ku) !== 0 && (r = e.memoizedProps.name, r != null && r !== "auto")) {
					var i = e.stateNode;
					i.paired = null, Ul === null && (Ul = /* @__PURE__ */ new Map()), Ul.set(r, i);
				}
				qu(e, t, n);
				break;
			default: qu(e, t, n);
		}
	}
	function Yu(e) {
		var t = e.alternate;
		if (t !== null && (e = t.child, e !== null)) {
			t.child = null;
			do
				t = e.sibling, e.sibling = null, e = t;
			while (e !== null);
		}
	}
	function Xu(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				du = r, $u(r, e);
			}
			Yu(e);
		}
		if (e.subtreeFlags & 10256) for (e = e.child; e !== null;) Zu(e), e = e.sibling;
	}
	function Zu(e) {
		switch (e.tag) {
			case 0:
			case 11:
			case 15:
				Xu(e), e.flags & 2048 && Tl(9, e, e.return);
				break;
			case 3:
			case 12:
				Xu(e);
				break;
			case 22:
				var t = e.stateNode;
				e.memoizedState !== null && t._visibility & 2 && (e.return === null || e.return.tag !== 13) ? (t._visibility &= -3, Qu(e)) : Xu(e);
				break;
			default: Xu(e);
		}
	}
	function Qu(e) {
		var t = e.deletions;
		if (e.flags & 16) {
			if (t !== null) for (var n = 0; n < t.length; n++) {
				var r = t[n];
				du = r, $u(r, e);
			}
			Yu(e);
		}
		for (e = e.child; e !== null;) {
			switch (t = e, t.tag) {
				case 0:
				case 11:
				case 15:
					Tl(8, t, t.return), Qu(t);
					break;
				case 22:
					n = t.stateNode, n._visibility & 2 && (n._visibility &= -3, Qu(t));
					break;
				default: Qu(t);
			}
			e = e.sibling;
		}
	}
	function $u(e, t) {
		for (; du !== null;) {
			var n = du;
			switch (n.tag) {
				case 0:
				case 11:
				case 15:
					Tl(8, n, t);
					break;
				case 23:
				case 22:
					if (n.memoizedState !== null && n.memoizedState.cachePool !== null) {
						var r = n.memoizedState.cachePool.pool;
						r != null && r.refCount++;
					}
					break;
				case 24: Fa(n.memoizedState.cache);
			}
			if (r = n.child, r !== null) r.return = n, du = r;
			else for (n = e; du !== null;) {
				r = du;
				var i = r.sibling, a = r.return;
				if (Su(r), r === n) {
					du = null;
					break;
				}
				if (i !== null) {
					i.return = a, du = i;
					break;
				}
				du = a;
			}
		}
	}
	var ed = {
		getCacheForType: function(e) {
			var t = Da(Na), n = t.data.get(e);
			return n === void 0 && (n = e(), t.data.set(e, n)), n;
		},
		cacheSignal: function() {
			return Da(Na).controller.signal;
		}
	}, td = typeof WeakMap == "function" ? WeakMap : Map, W = 0, G = null, K = null, q = 0, J = 0, nd = null, rd = !1, id = !1, ad = !1, od = 0, Y = 0, sd = 0, cd = 0, ld = 0, ud = 0, dd = 0, fd = null, pd = null, md = !1, hd = 0, gd = 0, _d = 1e400, vd = null, yd = null, X = 0, bd = null, xd = null, Sd = 0, Cd = 0, wd = null, Td = null, Ed = null, Dd = null, Od = null, kd = 0, Ad = null;
	function jd() {
		return W & 2 && q !== 0 ? q & -q : N.T === null ? St() : Pf();
	}
	function Md() {
		if (ud === 0) {
			if (!(q & 536870912) || R) {
				var e = ot;
				ot <<= 1, !(ot & 3932160) && (ot = 262144), ud = e;
			} else ud = 536870912;
		}
		return e = No.current, e !== null && (e.flags |= 32), ud;
	}
	function Nd(e, t) {
		if (t != null) {
			var n = e.stateNode, r = n.ref;
			r === null && (r = n.ref = Pp(bi(e.memoizedProps, n))), Dd === null && (Dd = []), Dd.push(t.bind(null, r));
		}
	}
	function Pd(e, t, n) {
		(e === G && (J === 2 || J === 9) || e.cancelPendingCommit !== null) && (Vd(e, 0), Rd(e, q, ud, !1)), ht(e, n), W & 2 && e === G || (e === G && (!(W & 2) && (cd |= n), Y === 4 && Rd(e, q, ud, !1)), Ef(e));
	}
	function Fd(e, t, n) {
		if (W & 6) throw Error(s(327));
		var r = !n && !(t & 127) && (t & e.expiredLanes) === 0 || ut(e, t), i = r ? Yd(e, t) : qd(e, t, !0), a = r;
		do {
			if (i === 0) {
				id && !r && Rd(e, t, 0, !1);
				break;
			}
			if (n = e.current.alternate, a && !Ld(n)) i = qd(e, t, !1), a = !1;
			else {
				if (i === 2) {
					if (a = t, e.errorRecoveryDisabledLanes & a) var o = 0;
					else o = e.pendingLanes & -536870913, o = o === 0 ? o & 536870912 ? 536870912 : 0 : o;
					if (o !== 0) {
						t = o;
						e: {
							var c = e;
							i = fd;
							var l = c.current.memoizedState.isDehydrated;
							if (l && (Vd(c, o).flags |= 256), o = qd(c, o, !1), o !== 2 && o !== 6) {
								if (ad && !l) {
									c.errorRecoveryDisabledLanes |= a, cd |= a, i = 4;
									break e;
								}
								a = pd, pd = i, a !== null && (pd === null ? pd = a : pd.push.apply(pd, a));
							}
							i = o;
						}
						if (a = !1, i !== 2) continue;
					}
				}
				if (i === 1) {
					Vd(e, 0), Rd(e, t, 0, !0);
					break;
				}
				e: {
					switch (r = e, a = i) {
						case 0:
						case 1: throw Error(s(345));
						case 4: if ((t & 4194048) !== t && (t & 62914560) !== t) break;
						case 6:
							Rd(r, t, ud, !rd);
							break e;
						case 2:
							pd = null;
							break;
						case 3:
						case 5: break;
						default: throw Error(s(329));
					}
					if ((t & 62914560) === t && (i = hd + 300 - Ue(), 10 < i)) {
						if (Rd(r, t, ud, !rd), lt(r, 0, !0) !== 0) break e;
						Sd = t, r.timeoutHandle = gp(Id.bind(null, r, n, pd, vd, md, t, ud, cd, dd, rd, a, "Throttled", -0, 0), i);
						break e;
					}
					Id(r, n, pd, vd, md, t, ud, cd, dd, rd, a, null, -0, 0);
				}
				break;
			}
		} while (1);
		Ef(e);
	}
	function Id(e, t, n, r, i, a, o, s, c, l, u, d, f, p) {
		e.timeoutHandle = -1;
		var m = t.subtreeFlags, h = (a & 335544064) === a;
		d = null, (h || m & 8192 || (m & 16785408) == 16785408) && (d = {
			stylesheets: null,
			count: 0,
			imgCount: 0,
			imgBytes: 0,
			suspenseyImages: [],
			waitingForImages: !0,
			waitingForViewTransition: !1,
			unsuspend: xn
		}, Ul = null, Ju(t, a, d), h && (m = d, h = e.containerInfo, h = (h.nodeType === 9 ? h : h.ownerDocument).__reactViewTransition, h != null && (m.count++, m.waitingForViewTransition = !0, m = nh.bind(m), h.finished.then(m, m))), m = (a & 62914560) === a ? hd - Ue() : (a & 4194048) === a ? gd - Ue() : 0, m = eh(d, m), m !== null) ? (Sd = a, e.cancelPendingCommit = m(nf.bind(null, e, t, a, n, r, i, o, s, c, l, u, d, null, f, p)), Rd(e, a, o, !l)) : nf(e, t, a, n, r, i, o, s, c, l, u, d);
	}
	function Ld(e) {
		for (var t = e;;) {
			var n = t.tag;
			if ((n === 0 || n === 11 || n === 15) && t.flags & 16384 && (n = t.updateQueue, n !== null && (n = n.stores, n !== null))) for (var r = 0; r < n.length; r++) {
				var i = n[r], a = i.getSnapshot;
				i = i.value;
				try {
					if (!Wr(a(), i)) return !1;
				} catch {
					return !1;
				}
			}
			if (n = t.child, t.subtreeFlags & 16384 && n !== null) n.return = t, t = n;
			else {
				if (t === e) break;
				for (; t.sibling === null;) {
					if (t.return === null || t.return === e) return !0;
					t = t.return;
				}
				t.sibling.return = t.return, t = t.sibling;
			}
		}
		return !0;
	}
	function Rd(e, t, n, r) {
		t = dt(e, t), t &= ~ld, t &= ~cd, e.suspendedLanes |= t, e.pingedLanes &= ~t, r && (e.warmLanes |= t), r = e.expirationTimes;
		for (var i = t; 0 < i;) {
			var a = 31 - tt(i), o = 1 << a;
			r[a] = -1, i &= ~o;
		}
		n !== 0 && _t(e, n, t);
	}
	function zd() {
		return W & 6 ? !0 : (Df(0, !1), !1);
	}
	function Bd() {
		if (K !== null) {
			if (J === 0) var e = K.return;
			else e = K, ya = va = null, ss(e), so = null, co = 0, e = K;
			for (; e !== null;) Cl(e.alternate, e), e = e.return;
			K = null;
		}
	}
	function Vd(e, t) {
		var n = e.timeoutHandle;
		return n !== -1 && (e.timeoutHandle = -1, _p(n)), n = e.cancelPendingCommit, n !== null && (e.cancelPendingCommit = null, n()), Sd = 0, Bd(), G = e, K = n = Li(e.current, null), q = t, J = 0, nd = null, rd = !1, id = ut(e, t), ad = !1, dd = ud = ld = cd = sd = Y = 0, pd = fd = null, md = !1, od = dt(e, t), Di(), n;
	}
	function Hd(e, t) {
		z = null, N.H = _c, t === Za || t === $a ? (t = ao(), J = 3) : t === Qa ? (t = ao(), J = 4) : J = t === Fc ? 8 : typeof t == "object" && t && typeof t.then == "function" ? 6 : 1, nd = t, K === null && (Y = 1, kc(e, Gi(t, e.current)));
	}
	function Ud() {
		var e = No.current;
		return e === null ? !0 : (q & 4194048) === q ? Po === null : (q & 62914560) === q || q & 536870912 ? e === Po : !1;
	}
	function Wd() {
		var e = N.H;
		return N.H = _c, e === null ? _c : e;
	}
	function Gd() {
		var e = N.A;
		return N.A = ed, e;
	}
	function Kd() {
		Y = 4, rd || (q & 4194048) !== q && No.current !== null || (id = !0), !(sd & 0x7ffffff) && !(cd & 0x7ffffff) || G === null || Rd(G, q, ud, !1);
	}
	function qd(e, t, n) {
		var r = W;
		W |= 2;
		var i = Wd(), a = Gd();
		(G !== e || q !== t) && (vd = null, Vd(e, t)), t = !1;
		var o = Y;
		e: do
			try {
				if (J !== 0 && K !== null) {
					var s = K, c = nd;
					switch (J) {
						case 8:
							Bd(), o = 6;
							break e;
						case 3:
						case 2:
						case 9:
						case 6:
							No.current === null && (t = !0);
							var l = J;
							if (J = 0, nd = null, $d(e, s, c, l), n && id) {
								o = 0;
								break e;
							}
							break;
						default: l = J, J = 0, nd = null, $d(e, s, c, l);
					}
				}
				Jd(), o = Y;
				break;
			} catch (t) {
				Hd(e, t);
			}
		while (1);
		return t && e.shellSuspendCounter++, ya = va = null, W = r, N.H = i, N.A = a, K === null && (G = null, q = 0, Di()), o;
	}
	function Jd() {
		for (; K !== null;) Zd(K);
	}
	function Yd(e, t) {
		var n = W;
		W |= 2;
		var r = Wd(), i = Gd();
		G !== e || q !== t ? (vd = null, _d = Ue() + 500, Vd(e, t)) : id = ut(e, t);
		e: do
			try {
				if (J !== 0 && K !== null) {
					t = K;
					var a = nd;
					t: switch (J) {
						case 1:
							J = 0, nd = null, $d(e, t, a, 1);
							break;
						case 2:
						case 9:
							if (to(a)) {
								J = 0, nd = null, Qd(t);
								break;
							}
							t = function() {
								J !== 2 && J !== 9 || G !== e || (J = 7), Ef(e);
							}, a.then(t, t);
							break e;
						case 3:
							J = 7;
							break e;
						case 4:
							J = 5;
							break e;
						case 7:
							to(a) ? (J = 0, nd = null, Qd(t)) : (J = 0, nd = null, $d(e, t, a, 7));
							break;
						case 5:
							var o = null;
							switch (K.tag) {
								case 26: o = K.memoizedState;
								case 5:
								case 27:
									var c = K;
									if (o ? Ym(o) : c.stateNode.complete) {
										J = 0, nd = null;
										var l = c.sibling;
										if (l !== null) K = l;
										else {
											var u = c.return;
											u === null ? K = null : (K = u, ef(u));
										}
										break t;
									}
							}
							J = 0, nd = null, $d(e, t, a, 5);
							break;
						case 6:
							J = 0, nd = null, $d(e, t, a, 6);
							break;
						case 8:
							Bd(), Y = 6;
							break e;
						default: throw Error(s(462));
					}
				}
				Xd();
				break;
			} catch (t) {
				Hd(e, t);
			}
		while (1);
		return ya = va = null, N.H = r, N.A = i, W = n, K === null ? (G = null, q = 0, Di(), Y) : 0;
	}
	function Xd() {
		for (; K !== null && !Ve();) Zd(K);
	}
	function Zd(e) {
		var t = hl(e.alternate, e, od);
		e.memoizedProps = e.pendingProps, t === null ? ef(e) : K = t;
	}
	function Qd(e) {
		var t = e, n = t.alternate;
		switch (t.tag) {
			case 15:
			case 0:
				t = Yc(n, t, t.pendingProps, t.type, void 0, q);
				break;
			case 11:
				t = Yc(n, t, t.pendingProps, t.type.render, t.ref, q);
				break;
			case 5:
				ss(t);
				var r = t;
				r === oa && (R ? (fa(r), r.tag === 5 && r.stateNode != null && (L = r.stateNode)) : (fa(r), R = !0));
			default: Cl(n, t), t = K = Ri(t, od), t = hl(n, t, od);
		}
		e.memoizedProps = e.pendingProps, t === null ? ef(e) : K = t;
	}
	function $d(e, t, n, r) {
		ya = va = null, ss(t), so = null, co = 0;
		var i = t.return;
		try {
			if (Pc(e, i, t, n, q)) {
				Y = 1, kc(e, Gi(n, e.current)), K = null;
				return;
			}
		} catch (t) {
			if (i !== null) throw K = i, t;
			Y = 1, kc(e, Gi(n, e.current)), K = null;
			return;
		}
		t.flags & 32768 ? (R || r === 1 ? e = !0 : id || q & 536870912 ? e = !1 : (rd = e = !0, (r === 2 || r === 9 || r === 3 || r === 6) && (r = No.current, r !== null && r.tag === 13 && (r.flags |= 16384))), tf(t, e)) : ef(t);
	}
	function ef(e) {
		var t = e;
		do {
			if (t.flags & 32768) {
				tf(t, rd);
				return;
			}
			e = t.return;
			var n = xl(t.alternate, t, od);
			if (n !== null) {
				K = n;
				return;
			}
			if (t = t.sibling, t !== null) {
				K = t;
				return;
			}
			K = t = e;
		} while (t !== null);
		Y === 0 && (Y = 5);
	}
	function tf(e, t) {
		do {
			var n = Sl(e.alternate, e);
			if (n !== null) {
				n.flags &= 32767, K = n;
				return;
			}
			if (n = e.return, n !== null && (n.flags |= 32768, n.subtreeFlags = 0, n.deletions = null), !t && (e = e.sibling, e !== null)) {
				K = e;
				return;
			}
			K = e = n;
		} while (e !== null);
		Y = 6, K = null;
	}
	function nf(e, t, n, r, i, a, o, c, l, u, d, f) {
		e.cancelPendingCommit = null;
		do
			df();
		while (X !== 0);
		if (W & 6) throw Error(s(327));
		if (t !== null) {
			if (t === e.current) throw Error(s(177));
			e === G && (K = G = null, q = 0), xd = t, bd = e, Sd = n, wd = i, Td = r, rf(e, t, n, o, c, l, f);
		}
	}
	function rf(e, t, n, r, i, a, o) {
		var s = t.lanes | t.childLanes;
		if (Cd = s, s |= Ei, gt(e, n, s, r, i, a), Dd = null, (n & 335544064) === n ? (Od = Ra(e), r = 10262) : (Od = null, r = 10256), (t.subtreeFlags & r) !== 0 || (t.flags & r) !== 0 ? (e.callbackNode = null, e.callbackPriority = 0, yf(qe, function() {
			return ff(), null;
		})) : (e.callbackNode = null, e.callbackPriority = 0), Hl = !1, r = !!(t.flags & 13878), t.subtreeFlags & 13878 || r) {
			r = N.T, N.T = null, i = P.p, P.p = 2, a = W, W |= 4;
			try {
				gu(e, t, n);
			} finally {
				W = a, P.p = i, N.T = r;
			}
		}
		X = 1, Hl ? Ed = Mp(o, e.containerInfo, Od, sf, cf, of, lf, ff, af, null, null) : (sf(), cf(), lf());
	}
	function af(e) {
		X !== 0 && (0, bd.onRecoverableError)(e, { componentStack: null });
	}
	function of() {
		X === 3 && (X = 0, Iu(xd, bd), X = 4);
	}
	function sf() {
		if (X === 1) {
			X = 0;
			var e = bd, t = xd, n = Sd, r = !!(t.flags & 13878);
			if (t.subtreeFlags & 13878 || r) {
				r = N.T, N.T = null;
				var i = P.p;
				P.p = 2;
				var a = W;
				W |= 4;
				try {
					pu = mu = !1, Mu(t, e, n), n = cp;
					var o = Xr(e.containerInfo), s = n.focusedElem, c = n.selectionRange;
					if (o !== s && s && s.ownerDocument && Yr(s.ownerDocument.documentElement, s)) {
						if (c !== null && Zr(s)) {
							var l = c.start, u = c.end;
							if (u === void 0 && (u = l), "selectionStart" in s) s.selectionStart = l, s.selectionEnd = Math.min(u, s.value.length);
							else {
								var d = s.ownerDocument || document, f = d && d.defaultView || window;
								if (f.getSelection) {
									var p = f.getSelection(), m = s.textContent.length, h = Math.min(c.start, m), g = c.end === void 0 ? h : Math.min(c.end, m);
									!p.extend && h > g && (o = g, g = h, h = o);
									var _ = Jr(s, h), v = Jr(s, g);
									if (_ && v && (p.rangeCount !== 1 || p.anchorNode !== _.node || p.anchorOffset !== _.offset || p.focusNode !== v.node || p.focusOffset !== v.offset)) {
										var y = d.createRange();
										y.setStart(_.node, _.offset), p.removeAllRanges(), h > g ? (p.addRange(y), p.extend(v.node, v.offset)) : (y.setEnd(v.node, v.offset), p.addRange(y));
									}
								}
							}
						}
						for (d = [], p = s; p = p.parentNode;) p.nodeType === 1 && d.push({
							element: p,
							left: p.scrollLeft,
							top: p.scrollTop
						});
						for (typeof s.focus == "function" && s.focus(), s = 0; s < d.length; s++) {
							var b = d[s];
							b.element.scrollLeft = b.left, b.element.scrollTop = b.top;
						}
					}
					gh = !!sp, cp = sp = null;
				} finally {
					W = a, P.p = i, N.T = r;
				}
			}
			e.current = t, X = 2;
		}
	}
	function cf() {
		if (X === 2) {
			X = 0;
			var e = bd, t = xd, n = !!(t.flags & 8772);
			if (t.subtreeFlags & 8772 || n) {
				n = N.T, N.T = null;
				var r = P.p;
				P.p = 2;
				var i = W;
				W |= 4;
				try {
					vu(e, t.alternate, t);
				} finally {
					W = i, P.p = r, N.T = n;
				}
			}
			X = 3;
		}
	}
	function lf() {
		if (X === 4 || X === 3) {
			X = 0;
			var e = Ed;
			Ed = null, He();
			var t = bd, n = xd, r = Sd, i = Td, a = (r & 335544064) === r ? 10262 : 10256;
			if ((n.subtreeFlags & a) !== 0 || (n.flags & a) !== 0 ? X = 5 : (X = 0, xd = bd = null, uf(t, t.pendingLanes)), a = t.pendingLanes, a === 0 && (yd = null), xt(r), n = n.stateNode, $e && typeof $e.onCommitFiberRoot == "function") try {
				$e.onCommitFiberRoot(Qe, n, void 0, (n.current.flags & 128) == 128);
			} catch {}
			if (i !== null) {
				n = N.T, a = P.p, P.p = 2, N.T = null;
				try {
					for (var o = t.onRecoverableError, s = 0; s < i.length; s++) {
						var c = i[s];
						o(c.value, { componentStack: c.stack });
					}
				} finally {
					N.T = n, P.p = a;
				}
			}
			if (i = Dd, o = Od, Od = null, i !== null && (Dd = null, o === null && (o = []), e !== null)) for (c = 0; c < i.length; c++) n = (0, i[c])(o), n !== void 0 && e.finished.finally(n);
			Sd & 3 && df(), Ef(t), a = t.pendingLanes, r & 261930 && a & 42 ? t === Ad ? kd++ : (kd = 0, Ad = t) : (kd = 0, Ad = null), Df(0, !1);
		}
	}
	function uf(e, t) {
		(e.pooledCacheLanes &= t) === 0 && (t = e.pooledCache, t != null && (e.pooledCache = null, Fa(t)));
	}
	function df() {
		return Ed !== null && (Ed.skipTransition(), Ed = null), sf(), cf(), lf(), ff();
	}
	function ff() {
		if (X !== 5) return !1;
		var e = bd, t = Cd;
		Cd = 0;
		var n = xt(Sd), r = N.T, i = P.p;
		try {
			P.p = 32 > n ? 32 : n, N.T = null, n = wd, wd = null;
			var a = bd, o = Sd;
			if (X = 0, xd = bd = null, Sd = 0, W & 6) throw Error(s(331));
			var c = W;
			if (W |= 4, Zu(a.current), Uu(a, a.current, o, n), W = c, Df(0, !1), $e && typeof $e.onPostCommitFiberRoot == "function") try {
				$e.onPostCommitFiberRoot(Qe, a);
			} catch {}
			return !0;
		} finally {
			P.p = i, N.T = r, uf(e, t);
		}
	}
	function pf(e, t, n) {
		t = Gi(n, t), t = jc(e.stateNode, t, 2), e = bo(e, t, 2), e !== null && (ht(e, 2), Ef(e));
	}
	function Z(e, t, n) {
		if (e.tag === 3) pf(e, e, n);
		else for (; t !== null;) {
			if (t.tag === 3) {
				pf(t, e, n);
				break;
			}
			if (t.tag === 1) {
				var r = t.stateNode;
				if (typeof t.type.getDerivedStateFromError == "function" || typeof r.componentDidCatch == "function" && (yd === null || !yd.has(r))) {
					e = Gi(n, e), n = Mc(2), r = bo(t, n, 2), r !== null && (Nc(n, r, t, e), ht(r, 2), Ef(r));
					break;
				}
			}
			t = t.return;
		}
	}
	function mf(e, t, n) {
		var r = e.pingCache;
		if (r === null) {
			r = e.pingCache = new td();
			var i = /* @__PURE__ */ new Set();
			r.set(t, i);
		} else i = r.get(t), i === void 0 && (i = /* @__PURE__ */ new Set(), r.set(t, i));
		i.has(n) || (ad = !0, i.add(n), e = hf.bind(null, e, t, n), t.then(e, e));
	}
	function hf(e, t, n) {
		var r = e.pingCache;
		r !== null && r.delete(t), e.pingedLanes |= e.suspendedLanes & n, e.warmLanes &= ~n, G === e && (q & n) === n && (Y === 4 || Y === 3 && (q & 62914560) === q && 300 > Ue() - hd ? W & 2 ? ld |= n : Vd(e, 0) : ld |= n, dd === q && (dd = 0)), Ef(e);
	}
	function gf(e, t) {
		t === 0 && (t = pt()), e = Ai(e, t), e !== null && (ht(e, t), Ef(e));
	}
	function _f(e) {
		var t = e.memoizedState, n = 0;
		t !== null && (n = t.retryLane), gf(e, n);
	}
	function vf(e, t) {
		var n = 0;
		switch (e.tag) {
			case 31:
			case 13:
				var r = e.stateNode, i = e.memoizedState;
				i !== null && (n = i.retryLane);
				break;
			case 19:
				r = e.stateNode;
				break;
			case 22:
				r = e.stateNode._retryCache;
				break;
			default: throw Error(s(314));
		}
		r !== null && r.delete(t), gf(e, n);
	}
	function yf(e, t) {
		return ze(e, t);
	}
	var bf = null, xf = null, Sf = !1, Cf = !1, wf = !1, Tf = 0;
	function Ef(e) {
		e !== xf && e.next === null && (xf === null ? bf = xf = e : xf = xf.next = e), Cf = !0, Sf || (Sf = !0, Nf());
	}
	function Df(e, t) {
		if (!wf && Cf) {
			wf = !0;
			do
				for (var n = !1, r = bf; r !== null;) {
					if (!t) {
						if (e !== 0) {
							var i = r.pendingLanes;
							if (i === 0) var a = 0;
							else {
								var o = r.suspendedLanes, s = r.pingedLanes;
								a = (1 << 31 - tt(42 | e) + 1) - 1, a &= i & ~(o & ~s), a = a & 0xc000095 ? a & 0xc000095 | 1 : a ? a | 2 : 0;
							}
							a !== 0 && (n = !0, Mf(r, a));
						} else a = q, a = lt(r, r === G ? a : 0, r.cancelPendingCommit !== null || r.timeoutHandle !== -1), !(a & 3) || ut(r, a) || (n = !0, Mf(r, a));
					}
					r = r.next;
				}
			while (n);
			wf = !1;
		}
	}
	function Of() {
		kf();
	}
	function kf() {
		Cf = Sf = !1;
		var e = 0;
		Tf !== 0 && hp() && (e = Tf);
		for (var t = Ue(), n = null, r = bf; r !== null;) {
			var i = r.next, a = Af(r, t);
			a === 0 ? (r.next = null, n === null ? bf = i : n.next = i, i === null && (xf = n)) : (n = r, (e !== 0 || a & 3) && (Cf = !0)), r = i;
		}
		X !== 0 && X !== 5 || Df(e, !1), Tf !== 0 && (Tf = 0);
	}
	function Af(e, t) {
		for (var n = e.suspendedLanes, r = e.pingedLanes, i = e.expirationTimes, a = e.pendingLanes & -62914561; 0 < a;) {
			var o = 31 - tt(a), s = 1 << o, c = i[o];
			c === -1 ? ((s & n) === 0 || (s & r) !== 0) && (i[o] = ft(s, t)) : c <= t && (e.expiredLanes |= s), a &= ~s;
		}
		if (t = G, n = q, n = lt(e, e === t ? n : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1), r = e.callbackNode, n === 0 || e === t && (J === 2 || J === 9) || e.cancelPendingCommit !== null) return r !== null && r !== null && Be(r), e.callbackNode = null, e.callbackPriority = 0;
		if (!(n & 3) || ut(e, n)) {
			if (t = n & -n, t === e.callbackPriority) return t;
			switch (r !== null && Be(r), xt(n)) {
				case 2:
				case 8:
					n = Ke;
					break;
				case 32:
					n = qe;
					break;
				case 268435456:
					n = Ye;
					break;
				default: n = qe;
			}
			return r = jf.bind(null, e), n = ze(n, r), e.callbackPriority = t, e.callbackNode = n, t;
		}
		return r !== null && r !== null && Be(r), e.callbackPriority = 2, e.callbackNode = null, 2;
	}
	function jf(e, t) {
		if (X !== 0 && X !== 5) return e.callbackNode = null, e.callbackPriority = 0, null;
		var n = e.callbackNode;
		if (df() && e.callbackNode !== n) return null;
		var r = q;
		return r = lt(e, e === G ? r : 0, e.cancelPendingCommit !== null || e.timeoutHandle !== -1), r === 0 ? null : (Fd(e, r, t), Af(e, Ue()), e.callbackNode != null && e.callbackNode === n ? jf.bind(null, e) : null);
	}
	function Mf(e, t) {
		if (df()) return null;
		Fd(e, t, !0);
	}
	function Nf() {
		bp(function() {
			W & 6 ? ze(Ge, Of) : kf();
		});
	}
	function Pf() {
		if (Tf === 0) {
			var e = Va;
			e === 0 && (e = at, at <<= 1, !(at & 261888) && (at = 256)), Tf = e;
		}
		return Tf;
	}
	function Ff(e) {
		return e == null || typeof e == "symbol" || typeof e == "boolean" ? null : typeof e == "function" ? e : bn(e);
	}
	function If(e, t, n, r, i) {
		if (t === "submit" && n && n.stateNode === i) {
			var a = Ff((i[Et] || null).action), o = r.submitter;
			o && (t = (t = o[Et] || null) ? Ff(t.formAction) : o.getAttribute("formAction"), t !== null && (a = t, o = null));
			var s = new Hn("action", "action", null, r, i);
			e.push({
				event: s,
				listeners: [{
					instance: null,
					listener: function() {
						if (r.defaultPrevented) {
							if (Tf !== 0) {
								var e = new FormData(i, o);
								rc(n, {
									pending: !0,
									data: e,
									method: i.method,
									action: a
								}, null, e);
							}
						} else typeof a == "function" && (s.preventDefault(), e = new FormData(i, o), rc(n, {
							pending: !0,
							data: e,
							method: i.method,
							action: a
						}, a, e));
					},
					currentTarget: i
				}]
			});
		}
	}
	for (var Lf = 0; Lf < _i.length; Lf++) {
		var Rf = _i[Lf];
		vi(Rf.toLowerCase(), "on" + (Rf[0].toUpperCase() + Rf.slice(1)));
	}
	vi(li, "onAnimationEnd"), vi(ui, "onAnimationIteration"), vi(di, "onAnimationStart"), vi("dblclick", "onDoubleClick"), vi("focusin", "onFocus"), vi("focusout", "onBlur"), vi(fi, "onTransitionRun"), vi(pi, "onTransitionStart"), vi(mi, "onTransitionCancel"), vi(hi, "onTransitionEnd"), Wt("onMouseEnter", ["mouseout", "mouseover"]), Wt("onMouseLeave", ["mouseout", "mouseover"]), Wt("onPointerEnter", ["pointerout", "pointerover"]), Wt("onPointerLeave", ["pointerout", "pointerover"]), Ut("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" ")), Ut("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" ")), Ut("onBeforeInput", [
		"compositionend",
		"keypress",
		"textInput",
		"paste"
	]), Ut("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" ")), Ut("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" ")), Ut("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var zf = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "), Bf = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(zf));
	function Vf(e, t) {
		t = !!(t & 4);
		for (var n = 0; n < e.length; n++) {
			var r = e[n], i = r.event;
			r = r.listeners;
			e: {
				var a = void 0;
				if (t) for (var o = r.length - 1; 0 <= o; o--) {
					var s = r[o], c = s.instance, l = s.currentTarget;
					if (s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						Ci(e);
					}
					i.currentTarget = null, a = c;
				}
				else for (o = 0; o < r.length; o++) {
					if (s = r[o], c = s.instance, l = s.currentTarget, s = s.listener, c !== a && i.isPropagationStopped()) break e;
					a = s, i.currentTarget = l;
					try {
						a(i);
					} catch (e) {
						Ci(e);
					}
					i.currentTarget = null, a = c;
				}
			}
		}
	}
	function Q(e, t) {
		var n = t[Ot];
		n === void 0 && (n = t[Ot] = /* @__PURE__ */ new Set());
		var r = e + "__bubble";
		n.has(r) || (Gf(t, e, 2, !1), n.add(r));
	}
	function Hf(e, t, n) {
		var r = 0;
		t && (r |= 4), Gf(n, e, r, t);
	}
	var Uf = "_reactListening" + Math.random().toString(36).slice(2);
	function Wf(e) {
		if (!e[Uf]) {
			e[Uf] = !0, Vt.forEach(function(t) {
				t !== "selectionchange" && (Bf.has(t) || Hf(t, !1, e), Hf(t, !0, e));
			});
			var t = e.nodeType === 9 ? e : e.ownerDocument;
			t === null || t[Uf] || (t[Uf] = !0, Hf("selectionchange", !1, t));
		}
	}
	function Gf(e, t, n, r) {
		switch (Ch(t)) {
			case 2:
				var i = _h;
				break;
			case 8:
				i = vh;
				break;
			default: i = yh;
		}
		n = i.bind(null, t, n, e), i = void 0, !jn || t !== "touchstart" && t !== "touchmove" && t !== "wheel" || (i = !0), r ? i === void 0 ? e.addEventListener(t, n, !0) : e.addEventListener(t, n, {
			capture: !0,
			passive: i
		}) : i === void 0 ? e.addEventListener(t, n, !1) : e.addEventListener(t, n, { passive: i });
	}
	function Kf(e, t, n, r, i) {
		var a = r;
		if (!(t & 1) && !(t & 2) && r !== null) e: for (;;) {
			if (r === null) return;
			var o = r.tag;
			if (o === 3 || o === 4) {
				var s = r.stateNode.containerInfo;
				if (s === i) break;
				if (o === 4) for (o = r.return; o !== null;) {
					var c = o.tag;
					if ((c === 3 || c === 4) && o.stateNode.containerInfo === i) return;
					o = o.return;
				}
				for (; s !== null;) {
					if (o = Ft(s), o === null) return;
					if (c = o.tag, c === 5 || c === 6 || c === 26 || c === 27) {
						r = a = o;
						continue e;
					}
					s = s.parentNode;
				}
			}
			r = r.return;
		}
		On(function() {
			var r = a, i = Cn(n), o = [];
			e: {
				var s = gi.get(e);
				if (s !== void 0) {
					var c = Hn, u = e;
					switch (e) {
						case "keypress": if (Ln(n) === 0) break e;
						case "keydown":
						case "keyup":
							c = or;
							break;
						case "focusin":
							u = "focus", c = Zn;
							break;
						case "focusout":
							u = "blur", c = Zn;
							break;
						case "beforeblur":
						case "afterblur":
							c = Zn;
							break;
						case "click": if (n.button === 2) break e;
						case "auxclick":
						case "dblclick":
						case "mousedown":
						case "mousemove":
						case "mouseup":
						case "mouseout":
						case "mouseover":
						case "contextmenu":
							c = Yn;
							break;
						case "drag":
						case "dragend":
						case "dragenter":
						case "dragexit":
						case "dragleave":
						case "dragover":
						case "dragstart":
						case "drop":
							c = Xn;
							break;
						case "touchcancel":
						case "touchend":
						case "touchmove":
						case "touchstart":
							c = lr;
							break;
						case li:
						case ui:
						case di:
							c = Qn;
							break;
						case hi:
							c = ur;
							break;
						case "scroll":
						case "scrollend":
							c = Wn;
							break;
						case "wheel":
							c = dr;
							break;
						case "copy":
						case "cut":
						case "paste":
							c = $n;
							break;
						case "gotpointercapture":
						case "lostpointercapture":
						case "pointercancel":
						case "pointerdown":
						case "pointermove":
						case "pointerout":
						case "pointerover":
						case "pointerup":
							c = sr;
							break;
						case "submit":
							c = cr;
							break;
						case "toggle":
						case "beforetoggle": c = fr;
					}
					var d = !!(t & 4), f = !d && (e === "scroll" || e === "scrollend"), p = d ? s === null ? null : s + "Capture" : s;
					d = [];
					for (var m = r, h; m !== null;) {
						var g = m;
						if (h = g.stateNode, g = g.tag, g !== 5 && g !== 26 && g !== 27 || h === null || p === null || (g = kn(m, p), g != null && d.push(qf(m, g, h))), f) break;
						m = m.return;
					}
					0 < d.length && (s = new c(s, u, null, n, i), o.push({
						event: s,
						listeners: d
					}));
				}
			}
			if (!(t & 7)) {
				e: {
					if (c = e === "mouseover" || e === "pointerover", s = e === "mouseout" || e === "pointerout", c && n !== Sn && (u = n.relatedTarget || n.fromElement) && (Ft(u) || u[Dt])) break e;
					(s || c) && (u = i.window === i ? i : (c = i.ownerDocument) ? c.defaultView || c.parentWindow : window, s ? (c = n.relatedTarget || n.toElement, s = r, c = c ? Ft(c) : null, c !== null && (f = l(c), d = c.tag, c !== f || d !== 5 && d !== 27 && d !== 6) && (c = null)) : (s = null, c = r), s !== c && (d = Yn, g = "onMouseLeave", p = "onMouseEnter", m = "mouse", (e === "pointerout" || e === "pointerover") && (d = sr, g = "onPointerLeave", p = "onPointerEnter", m = "pointer"), f = s == null ? u : Lt(s), h = c == null ? u : Lt(c), u = new d(g, m + "leave", s, n, i), u.target = f, u.relatedTarget = h, g = null, Ft(i) === r && (d = new d(p, m + "enter", c, n, i), d.target = h, d.relatedTarget = f, g = d), f = g, d = s && c ? E(s, c, Yf) : null, s !== null && Xf(o, u, s, d, !1), c !== null && f !== null && Xf(o, f, c, d, !0)));
				}
				e: {
					if (s = r ? Lt(r) : window, c = s.nodeName && s.nodeName.toLowerCase(), c === "select" || c === "input" && s.type === "file") var _ = Mr;
					else if (Er(s)) {
						if (Nr) _ = Hr;
						else {
							_ = Br;
							var v = zr;
						}
					} else c = s.nodeName, !c || c.toLowerCase() !== "input" || s.type !== "checkbox" && s.type !== "radio" ? r && _n(r.elementType) && (_ = Mr) : _ = Vr;
					if (_ &&= _(e, r)) {
						Dr(o, _, n, i);
						break e;
					}
					v && v(e, s, r);
				}
				switch (v = r ? Lt(r) : window, e) {
					case "focusin":
						(Er(v) || v.contentEditable === "true") && ($r = v, ei = r, ti = null);
						break;
					case "focusout":
						ti = ei = $r = null;
						break;
					case "mousedown":
						ni = !0;
						break;
					case "contextmenu":
					case "mouseup":
					case "dragend":
						ni = !1, ri(o, n, i);
						break;
					case "selectionchange": if (Qr) break;
					case "keydown":
					case "keyup": ri(o, n, i);
				}
				var y;
				if (mr) e: {
					switch (e) {
						case "compositionstart":
							var b = "onCompositionStart";
							break e;
						case "compositionend":
							b = "onCompositionEnd";
							break e;
						case "compositionupdate":
							b = "onCompositionUpdate";
							break e;
					}
					b = void 0;
				}
				else Sr ? br(e, n) && (b = "onCompositionEnd") : e === "keydown" && n.keyCode === 229 && (b = "onCompositionStart");
				b && (_r && n.locale !== "ko" && (Sr || b !== "onCompositionStart" ? b === "onCompositionEnd" && Sr && (y = In()) : (Nn = i, Pn = "value" in Nn ? Nn.value : Nn.textContent, Sr = !0)), v = Jf(r, b), 0 < v.length && (b = new er(b, e, null, n, i), o.push({
					event: b,
					listeners: v
				}), y ? b.data = y : (y = xr(n), y !== null && (b.data = y)))), (y = gr ? Cr(e, n) : wr(e, n)) && (b = Jf(r, "onBeforeInput"), 0 < b.length && (v = new er("onBeforeInput", "beforeinput", null, n, i), o.push({
					event: v,
					listeners: b
				}), v.data = y)), If(o, e, r, n, i);
			}
			Vf(o, t);
		});
	}
	function qf(e, t, n) {
		return {
			instance: e,
			listener: t,
			currentTarget: n
		};
	}
	function Jf(e, t) {
		for (var n = t + "Capture", r = []; e !== null;) {
			var i = e, a = i.stateNode;
			if (i = i.tag, i !== 5 && i !== 26 && i !== 27 || a === null || (i = kn(e, n), i != null && r.unshift(qf(e, i, a)), i = kn(e, t), i != null && r.push(qf(e, i, a))), e.tag === 3) return r;
			e = e.return;
		}
		return [];
	}
	function Yf(e) {
		if (e === null) return null;
		do
			e = e.return;
		while (e && e.tag !== 5 && e.tag !== 27);
		return e || null;
	}
	function Xf(e, t, n, r, i) {
		for (var a = t._reactName, o = []; n !== null && n !== r;) {
			var s = n, c = s.alternate, l = s.stateNode;
			if (s = s.tag, c !== null && c === r) break;
			s !== 5 && s !== 26 && s !== 27 || l === null || (c = l, i ? (l = kn(n, a), l != null && o.unshift(qf(n, l, c))) : i || (l = kn(n, a), l != null && o.push(qf(n, l, c)))), n = n.return;
		}
		o.length !== 0 && e.push({
			event: t,
			listeners: o
		});
	}
	var Zf = /\r\n?/g, Qf = /\u0000|\uFFFD/g;
	function $f(e) {
		return (typeof e == "string" ? e : "" + e).replace(Zf, "\n").replace(Qf, "");
	}
	function ep(e, t) {
		return t = $f(t), $f(e) === t;
	}
	function $(e, t, n, r, i, a) {
		switch (n) {
			case "children":
				if (typeof r == "string") t === "body" || t === "textarea" && r === "" || pn(e, r);
				else if (typeof r == "number" || typeof r == "bigint") t !== "body" && pn(e, "" + r);
				else return;
				break;
			case "className":
				Zt(e, "class", r);
				break;
			case "tabIndex":
				Zt(e, "tabindex", r);
				break;
			case "dir":
			case "role":
			case "viewBox":
			case "width":
			case "height":
				Zt(e, n, r);
				break;
			case "style":
				gn(e, r, a);
				return;
			case "data": if (t !== "object") {
				Zt(e, "data", r);
				break;
			}
			case "src":
			case "href":
				if (r === "" && (t !== "a" || n !== "href") || r == null || typeof r == "function" || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = bn(r), e.setAttribute(n, r);
				break;
			case "action":
			case "formAction":
				if (typeof r == "function") {
					e.setAttribute(n, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
					break;
				}
				if (typeof a == "function" && (n === "formAction" ? (t !== "input" && $(e, t, "name", i.name, i, null), $(e, t, "formEncType", i.formEncType, i, null), $(e, t, "formMethod", i.formMethod, i, null), $(e, t, "formTarget", i.formTarget, i, null)) : ($(e, t, "encType", i.encType, i, null), $(e, t, "method", i.method, i, null), $(e, t, "target", i.target, i, null))), r == null || typeof r == "symbol" || typeof r == "boolean") {
					e.removeAttribute(n);
					break;
				}
				r = bn(r), e.setAttribute(n, r);
				break;
			case "onClick":
				r != null && (e.onclick = xn);
				return;
			case "onScroll":
				r != null && Q("scroll", e);
				return;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				return;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(s(61));
					if (n = r.__html, n != null) {
						if (i.children != null) throw Error(s(60));
						a?.__html !== n && (e.innerHTML = n);
					}
				}
				break;
			case "multiple":
				e.multiple = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "muted":
				e.muted = r && typeof r != "function" && typeof r != "symbol";
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "defaultValue":
			case "defaultChecked":
			case "innerHTML":
			case "ref":
			case "autoFocus": break;
			case "xlinkHref":
				if (r == null || typeof r == "function" || typeof r == "boolean" || typeof r == "symbol") {
					e.removeAttribute("xlink:href");
					break;
				}
				n = bn(r), e.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", n);
				break;
			case "contentEditable":
			case "spellCheck":
			case "draggable":
			case "value":
			case "autoReverse":
			case "externalResourcesRequired":
			case "focusable":
			case "preserveAlpha":
				r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "inert":
			case "allowFullScreen":
			case "async":
			case "autoPlay":
			case "controls":
			case "credentialless":
			case "default":
			case "defer":
			case "disabled":
			case "disablePictureInPicture":
			case "disableRemotePlayback":
			case "formNoValidate":
			case "hidden":
			case "loop":
			case "noModule":
			case "noValidate":
			case "open":
			case "playsInline":
			case "readOnly":
			case "required":
			case "reversed":
			case "scoped":
			case "seamless":
			case "itemScope":
				r && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, "") : e.removeAttribute(n);
				break;
			case "capture":
			case "download":
				!0 === r ? e.setAttribute(n, "") : !1 !== r && r != null && typeof r != "function" && typeof r != "symbol" ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "cols":
			case "rows":
			case "size":
			case "span":
				r != null && typeof r != "function" && typeof r != "symbol" && !isNaN(r) && 1 <= r ? e.setAttribute(n, r) : e.removeAttribute(n);
				break;
			case "rowSpan":
			case "start":
				r == null || typeof r == "function" || typeof r == "symbol" || isNaN(r) ? e.removeAttribute(n) : e.setAttribute(n, r);
				break;
			case "popover":
				Q("beforetoggle", e), Q("toggle", e), Xt(e, "popover", r);
				break;
			case "xlinkActuate":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:actuate", r);
				break;
			case "xlinkArcrole":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:arcrole", r);
				break;
			case "xlinkRole":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:role", r);
				break;
			case "xlinkShow":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:show", r);
				break;
			case "xlinkTitle":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:title", r);
				break;
			case "xlinkType":
				Qt(e, "http://www.w3.org/1999/xlink", "xlink:type", r);
				break;
			case "xmlBase":
				Qt(e, "http://www.w3.org/XML/1998/namespace", "xml:base", r);
				break;
			case "xmlLang":
				Qt(e, "http://www.w3.org/XML/1998/namespace", "xml:lang", r);
				break;
			case "xmlSpace":
				Qt(e, "http://www.w3.org/XML/1998/namespace", "xml:space", r);
				break;
			case "is":
				Xt(e, "is", r);
				break;
			case "innerText":
			case "textContent": return;
			default: if (!(2 < n.length) || n[0] !== "o" && n[0] !== "O" || n[1] !== "n" && n[1] !== "N") n = vn.get(n) || n, Xt(e, n, r);
			else return;
		}
		I = !0;
	}
	function tp(e, t, n, r, i, a) {
		switch (n) {
			case "style":
				gn(e, r, a);
				return;
			case "dangerouslySetInnerHTML":
				if (r != null) {
					if (typeof r != "object" || !("__html" in r)) throw Error(s(61));
					if (n = r.__html, n != null) {
						if (i.children != null) throw Error(s(60));
						a?.__html !== n && (e.innerHTML = n);
					}
				}
				break;
			case "children":
				if (typeof r == "string") pn(e, r);
				else if (typeof r == "number" || typeof r == "bigint") pn(e, "" + r);
				else return;
				break;
			case "onScroll":
				r != null && Q("scroll", e);
				return;
			case "onScrollEnd":
				r != null && Q("scrollend", e);
				return;
			case "onClick":
				r != null && (e.onclick = xn);
				return;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "innerHTML":
			case "ref":
			case "innerText":
			case "textContent": return;
			default:
				if (!Ht.hasOwnProperty(n)) e: {
					if (n[0] === "o" && n[1] === "n" && (i = n.endsWith("Capture"), a = n.slice(2, i ? n.length - 7 : void 0), t = e[Et] || null, t = t == null ? null : t[n], typeof t == "function" && e.removeEventListener(a, t, i), typeof r == "function")) {
						typeof t != "function" && t !== null && (n in e ? e[n] = null : e.hasAttribute(n) && e.removeAttribute(n)), e.addEventListener(a, r, i);
						break e;
					}
					I = !0, n in e ? e[n] = r : !0 === r ? e.setAttribute(n, "") : Xt(e, n, r);
				}
				return;
		}
		I = !0;
	}
	function np(e, t, n) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "img":
				Q("error", e), Q("load", e);
				var r = !1, i = !1, a;
				for (a in n) if (n.hasOwnProperty(a)) {
					var o = n[a];
					if (o != null) switch (a) {
						case "src":
							r = !0;
							break;
						case "srcSet":
							i = !0;
							break;
						case "children":
						case "dangerouslySetInnerHTML": throw Error(s(137, t));
						default: $(e, t, a, o, n, null);
					}
				}
				i && $(e, t, "srcSet", n.srcSet, n, null), r && $(e, t, "src", n.src, n, null);
				return;
			case "input":
				Q("invalid", e);
				var c = a = o = i = null, l = null, u = null;
				for (r in n) if (n.hasOwnProperty(r)) {
					var d = n[r];
					if (d != null) switch (r) {
						case "name":
							i = d;
							break;
						case "type":
							o = d;
							break;
						case "checked":
							l = d;
							break;
						case "defaultChecked":
							u = d;
							break;
						case "value":
							a = d;
							break;
						case "defaultValue":
							c = d;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (d != null) throw Error(s(137, t));
							break;
						default: $(e, t, r, d, n, null);
					}
				}
				cn(e, a, c, l, u, o, i, !1);
				return;
			case "select":
				for (i in Q("invalid", e), r = o = a = null, n) if (n.hasOwnProperty(i) && (c = n[i], c != null)) switch (i) {
					case "value":
						a = c;
						break;
					case "defaultValue":
						o = c;
						break;
					case "multiple": r = c;
					default: $(e, t, i, c, n, null);
				}
				t = a, n = o, e.multiple = !!r, t == null ? n != null && un(e, !!r, n, !0) : un(e, !!r, t, !1);
				return;
			case "textarea":
				for (o in Q("invalid", e), a = i = r = null, n) if (n.hasOwnProperty(o) && (c = n[o], c != null)) switch (o) {
					case "value":
						r = c;
						break;
					case "defaultValue":
						i = c;
						break;
					case "children":
						a = c;
						break;
					case "dangerouslySetInnerHTML":
						if (c != null) throw Error(s(91));
						break;
					default: $(e, t, o, c, n, null);
				}
				fn(e, r, i, a);
				return;
			case "option":
				for (l in n) n.hasOwnProperty(l) && (r = n[l], r != null) && (l === "selected" ? e.selected = r && typeof r != "function" && typeof r != "symbol" : $(e, t, l, r, n, null));
				return;
			case "dialog":
				Q("beforetoggle", e), Q("toggle", e), Q("cancel", e), Q("close", e);
				break;
			case "iframe":
			case "object":
				Q("load", e);
				break;
			case "video":
			case "audio":
				for (r = 0; r < zf.length; r++) Q(zf[r], e);
				break;
			case "image":
				Q("error", e), Q("load", e);
				break;
			case "details":
				Q("toggle", e);
				break;
			case "embed":
			case "source":
			case "link": Q("error", e), Q("load", e);
			case "area":
			case "base":
			case "br":
			case "col":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "track":
			case "wbr":
			case "menuitem":
				for (u in n) if (n.hasOwnProperty(u) && (r = n[u], r != null)) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML": throw Error(s(137, t));
					default: $(e, t, u, r, n, null);
				}
				return;
			default: if (_n(t)) {
				for (d in n) n.hasOwnProperty(d) && (r = n[d], r !== void 0 && tp(e, t, d, r, n, void 0));
				return;
			}
		}
		for (c in n) n.hasOwnProperty(c) && (r = n[c], r != null && $(e, t, c, r, n, null));
	}
	var rp = {};
	function ip(e, t, n, r) {
		switch (t) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "input":
				var i = null, a = null, o = null, c = null, l = null, u = null, d = null;
				for (m in n) {
					var f = n[m];
					if (n.hasOwnProperty(m) && f != null) switch (m) {
						case "checked":
						case "value": break;
						case "defaultValue": l = f;
						default: r.hasOwnProperty(m) || $(e, t, m, null, r, f);
					}
				}
				for (var p in r) {
					var m = r[p];
					if (f = n[p], r.hasOwnProperty(p) && (m != null || f != null)) switch (p) {
						case "type":
							m !== f && (I = !0), a = m;
							break;
						case "name":
							m !== f && (I = !0), i = m;
							break;
						case "checked":
							m !== f && (I = !0), u = m;
							break;
						case "defaultChecked":
							m !== f && (I = !0), d = m;
							break;
						case "value":
							m !== f && (I = !0), o = m;
							break;
						case "defaultValue":
							m !== f && (I = !0), c = m;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (m != null) throw Error(s(137, t));
							break;
						default: m !== f && $(e, t, p, m, r, f);
					}
				}
				sn(e, o, c, l, u, d, a, i);
				return;
			case "select":
				for (a in m = o = c = p = null, n) if (l = n[a], n.hasOwnProperty(a) && l != null) switch (a) {
					case "value": break;
					case "multiple": m = l;
					default: r.hasOwnProperty(a) || $(e, t, a, null, r, l);
				}
				for (i in r) if (a = r[i], l = n[i], r.hasOwnProperty(i) && (a != null || l != null)) switch (i) {
					case "value":
						a !== l && (I = !0), p = a;
						break;
					case "defaultValue":
						a !== l && (I = !0), c = a;
						break;
					case "multiple": a !== l && (I = !0), o = a;
					default: a !== l && $(e, t, i, a, r, l);
				}
				t = c, n = o, r = m, p == null ? !!r != !!n && (t == null ? un(e, !!n, n ? [] : "", !1) : un(e, !!n, t, !0)) : un(e, !!n, p, !1);
				return;
			case "textarea":
				for (c in m = p = null, n) if (i = n[c], n.hasOwnProperty(c) && i != null && !r.hasOwnProperty(c)) switch (c) {
					case "value":
					case "children": break;
					default: $(e, t, c, null, r, i);
				}
				for (o in r) if (i = r[o], a = n[o], r.hasOwnProperty(o) && (i != null || a != null)) switch (o) {
					case "value":
						i !== a && (I = !0), p = i;
						break;
					case "defaultValue":
						i !== a && (I = !0), m = i;
						break;
					case "children": break;
					case "dangerouslySetInnerHTML":
						if (i != null) throw Error(s(91));
						break;
					default: i !== a && $(e, t, o, i, r, a);
				}
				dn(e, p, m);
				return;
			case "option":
				for (var h in n) p = n[h], n.hasOwnProperty(h) && p != null && !r.hasOwnProperty(h) && (h === "selected" ? e.selected = !1 : $(e, t, h, null, r, p));
				for (l in r) p = r[l], m = n[l], r.hasOwnProperty(l) && p !== m && (p != null || m != null) && (l === "selected" ? (p !== m && (I = !0), e.selected = p && typeof p != "function" && typeof p != "symbol") : $(e, t, l, p, r, m));
				return;
			case "img":
			case "link":
			case "area":
			case "base":
			case "br":
			case "col":
			case "embed":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "source":
			case "track":
			case "wbr":
			case "menuitem":
				for (var g in n) p = n[g], n.hasOwnProperty(g) && p != null && !r.hasOwnProperty(g) && $(e, t, g, null, r, p);
				for (u in r) if (p = r[u], m = n[u], r.hasOwnProperty(u) && p !== m && (p != null || m != null)) switch (u) {
					case "children":
					case "dangerouslySetInnerHTML":
						if (p != null) throw Error(s(137, t));
						break;
					default: $(e, t, u, p, r, m);
				}
				return;
			default: if (_n(t)) {
				for (var _ in n) p = n[_], n.hasOwnProperty(_) && p !== void 0 && !r.hasOwnProperty(_) && tp(e, t, _, void 0, r, p);
				for (d in r) p = r[d], m = n[d], !r.hasOwnProperty(d) || p === m || p === void 0 && m === void 0 || tp(e, t, d, p, r, m);
				return;
			}
		}
		for (var v in n) p = n[v], n.hasOwnProperty(v) && p != null && !r.hasOwnProperty(v) && $(e, t, v, null, r, p);
		for (f in r) p = r[f], m = n[f], !r.hasOwnProperty(f) || p === m || p == null && m == null || $(e, t, f, p, r, m);
	}
	function ap(e) {
		switch (e) {
			case "css":
			case "script":
			case "font":
			case "img":
			case "image":
			case "input":
			case "link": return !0;
			default: return !1;
		}
	}
	function op() {
		if (typeof performance.getEntriesByType == "function") {
			for (var e = 0, t = 0, n = performance.getEntriesByType("resource"), r = 0; r < n.length; r++) {
				var i = n[r], a = i.transferSize, o = i.initiatorType, s = i.duration;
				if (a && s && ap(o)) {
					for (o = 0, s = i.responseEnd, r += 1; r < n.length; r++) {
						var c = n[r], l = c.startTime;
						if (l > s) break;
						var u = c.transferSize, d = c.initiatorType;
						u && ap(d) && (c = c.responseEnd, o += u * (c < s ? 1 : (s - l) / (c - l)));
					}
					if (--r, t += 8 * (a + o) / (i.duration / 1e3), e++, 10 < e) break;
				}
			}
			if (0 < e) return t / e / 1e6;
		}
		return navigator.connection && (e = navigator.connection.downlink, typeof e == "number") ? e : 5;
	}
	var sp = null, cp = null;
	function lp(e) {
		return e.nodeType === 9 ? e : e.ownerDocument;
	}
	function up(e) {
		switch (e) {
			case "http://www.w3.org/2000/svg": return 1;
			case "http://www.w3.org/1998/Math/MathML": return 2;
			default: return 0;
		}
	}
	function dp(e, t) {
		if (e === 0) switch (t) {
			case "svg": return 1;
			case "math": return 2;
			default: return 0;
		}
		return e === 1 && t === "foreignObject" ? 0 : e;
	}
	function fp(e, t, n, r) {
		return n = lp(n).createElement(e), n[Tt] = r, n[Et] = t, np(n, e, t), zt(n), n;
	}
	function pp(e, t) {
		return e === "textarea" || e === "noscript" || typeof t.children == "string" || typeof t.children == "number" || typeof t.children == "bigint" || typeof t.dangerouslySetInnerHTML == "object" && t.dangerouslySetInnerHTML !== null && t.dangerouslySetInnerHTML.__html != null;
	}
	var mp = null;
	function hp() {
		var e = window.event;
		return e && e.type === "popstate" ? e !== mp && (mp = e, !0) : (mp = null, !1);
	}
	var gp = typeof setTimeout == "function" ? setTimeout : void 0, _p = typeof clearTimeout == "function" ? clearTimeout : void 0, vp = typeof Promise == "function" ? Promise : void 0, yp = typeof requestAnimationFrame == "function" ? requestAnimationFrame : gp, bp = typeof queueMicrotask == "function" ? queueMicrotask : vp === void 0 ? gp : function(e) {
		return vp.resolve(null).then(e).catch(xp);
	};
	function xp(e) {
		setTimeout(function() {
			throw e;
		});
	}
	function Sp(e) {
		return e === "head";
	}
	function Cp(e, t) {
		var n = t, r = 0;
		do {
			var i = n.nextSibling;
			if (e.removeChild(n), i && i.nodeType === 8) {
				if (n = i.data, n === "/$" || n === "/&") {
					if (r === 0) {
						e.removeChild(i), Hh(t);
						return;
					}
					r--;
				} else if (n === "$" || n === "$?" || n === "$~" || n === "$!" || n === "&") r++;
				else if (n === "html") _m(e.ownerDocument.documentElement);
				else if (n === "head") {
					n = e.ownerDocument.head, _m(n);
					for (var a = n.firstChild; a;) {
						var o = a.nextSibling, s = a.nodeName;
						a[Mt] || s === "SCRIPT" || s === "STYLE" || s === "LINK" && a.rel.toLowerCase() === "stylesheet" || n.removeChild(a), a = o;
					}
				} else n === "body" && _m(e.ownerDocument.body);
			}
			n = i;
		} while (n);
		Hh(t);
	}
	function wp(e, t) {
		var n = e;
		e = 0;
		do {
			var r = n.nextSibling;
			if (n.nodeType === 1 ? t ? (n._stashedDisplay = n.style.display, n.style.display = "none") : (n.style.display = n._stashedDisplay || "", n.getAttribute("style") === "" && n.removeAttribute("style")) : n.nodeType === 3 && (t ? (n._stashedText = n.nodeValue, n.nodeValue = "") : n.nodeValue = n._stashedText || ""), r && r.nodeType === 8) {
				if (n = r.data, n === "/$") {
					if (e === 0) break;
					e--;
				} else n !== "$" && n !== "$?" && n !== "$~" && n !== "$!" || e++;
			}
			n = r;
		} while (n);
	}
	function Tp(e, t, n) {
		if (t = CSS.escape(t) === t ? t : "r-" + btoa(t).replace(/=/g, ""), e.style.viewTransitionName = t, n != null && (e.style.viewTransitionClass = n), n = getComputedStyle(e), n.display === "inline") {
			if (t = e.getClientRects(), t.length === 1) var r = 1;
			else for (var i = r = 0; i < t.length; i++) {
				var a = t[i];
				0 < a.width && 0 < a.height && r++;
			}
			r === 1 && (e = e.style, e.display = t.length === 1 ? "inline-block" : "block", e.marginTop = "-" + n.paddingTop, e.marginBottom = "-" + n.paddingBottom);
		}
	}
	function Ep(e, t) {
		e = e.style, t = t.style;
		var n = t == null ? null : t.hasOwnProperty("viewTransitionName") ? t.viewTransitionName : t.hasOwnProperty("view-transition-name") ? t["view-transition-name"] : null;
		e.viewTransitionName = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), n = t == null ? null : t.hasOwnProperty("viewTransitionClass") ? t.viewTransitionClass : t.hasOwnProperty("view-transition-class") ? t["view-transition-class"] : null, e.viewTransitionClass = n == null || typeof n == "boolean" ? "" : ("" + n).trim(), e.display === "inline-block" && (t == null ? e.display = e.margin = "" : (n = t.display, e.display = n == null || typeof n == "boolean" ? "" : n, n = t.margin, n == null ? (n = t.hasOwnProperty("marginTop") ? t.marginTop : t["margin-top"], e.marginTop = n == null || typeof n == "boolean" ? "" : n, t = t.hasOwnProperty("marginBottom") ? t.marginBottom : t["margin-bottom"], e.marginBottom = t == null || typeof t == "boolean" ? "" : t) : e.margin = n));
	}
	function Dp(e, t, n) {
		return n = n.ownerDocument.defaultView, {
			rect: e,
			abs: t.position === "absolute" || t.position === "fixed",
			clip: t.clipPath !== "none" || t.overflow !== "visible" || t.filter !== "none" || t.mask !== "none" || t.mask !== "none" || t.borderRadius !== "0px",
			view: 0 <= e.bottom && 0 <= e.right && e.top <= n.innerHeight && e.left <= n.innerWidth
		};
	}
	function Op(e) {
		return Dp(e.getBoundingClientRect(), getComputedStyle(e), e);
	}
	function kp(e) {
		var t = e.getBoundingClientRect();
		t = new DOMRect(t.x + 2e4, t.y + 2e4, t.width, t.height);
		var n = getComputedStyle(e);
		return Dp(t, n, e);
	}
	function Ap(e) {
		return e.documentElement.clientHeight;
	}
	function jp(e) {
		this.addEventListener("load", e), this.addEventListener("error", e);
	}
	function Mp(e, t, n, r, i, a, o, s, c) {
		var l = t.nodeType === 9 ? t : t.ownerDocument;
		try {
			var u = l.startViewTransition({
				update: function() {
					var t = l.defaultView, n = t.navigation && t.navigation.transition, o = l.fonts.status;
					r();
					var s = [];
					if (o === "loaded" && (Ap(l), l.fonts.status === "loading" && s.push(l.fonts.ready)), o = s.length, e !== null) for (var c = e.suspenseyImages, u = 0, d = 0; d < c.length; d++) {
						var f = c[d];
						if (!f.complete) {
							var p = f.getBoundingClientRect();
							if (0 < p.bottom && 0 < p.right && p.top < t.innerHeight && p.left < t.innerWidth) {
								if (u += Xm(f), u > $m) {
									s.length = o;
									break;
								}
								f = new Promise(jp.bind(f)), s.push(f);
							}
						}
					}
					if (0 < s.length) return t = Promise.race([Promise.all(s), new Promise(function(e) {
						return setTimeout(e, 500);
					})]).then(i, i), (n ? Promise.allSettled([n.finished, t]) : t).then(a, a);
					if (i(), n) return n.finished.then(a, a);
					a();
				},
				types: n
			});
			l.__reactViewTransition = u;
			var d = [];
			return u.ready.then(function() {
				for (var e = l.documentElement.getAnimations({ subtree: !0 }), t = 0; t < e.length; t++) {
					var n = e[t], r = n.effect, i = r.pseudoElement;
					if (i != null && i.startsWith("::view-transition")) {
						d.push(n), n = r.getKeyframes();
						for (var a = i = void 0, s = !0, c = 0; c < n.length; c++) {
							var u = n[c], f = u.width;
							if (i === void 0) i = f;
							else if (i !== f) {
								s = !1;
								break;
							}
							if (f = u.height, a === void 0) a = f;
							else if (a !== f) {
								s = !1;
								break;
							}
							delete u.width, delete u.height, u.transform === "none" && delete u.transform;
						}
						s && i !== void 0 && a !== void 0 && (r.setKeyframes(n), s = getComputedStyle(r.target, r.pseudoElement), s.width !== i || s.height !== a) && (s = n[0], s.width = i, s.height = a, s = n[n.length - 1], s.width = i, s.height = a, r.setKeyframes(n));
					}
				}
				o();
			}, function(e) {
				l.__reactViewTransition === u && (l.__reactViewTransition = null);
				try {
					if (typeof e == "object" && e) switch (e.name) {
						case "InvalidStateError": (e.message === "View transition was skipped because document visibility state is hidden." || e.message === "Skipping view transition because document visibility state has become hidden." || e.message === "Skipping view transition because viewport size changed." || e.message === "Transition was aborted because of invalid state") && (e = null);
					}
					e !== null && c(e);
				} finally {
					r(), i(), o();
				}
			}), u.finished.finally(function() {
				for (var e = 0; e < d.length; e++) d[e].cancel();
				l.__reactViewTransition === u && (l.__reactViewTransition = null), s();
			}), u;
		} catch {
			return r(), i(), o(), null;
		}
	}
	function Np(e, t) {
		this._scope = document.documentElement, this._selector = "::view-transition-" + e + "(" + t + ")";
	}
	Np.prototype.animate = function(e, t) {
		return t = typeof t == "number" ? { duration: t } : D({}, t), t.pseudoElement = this._selector, this._scope.animate(e, t);
	}, Np.prototype.getAnimations = function() {
		for (var e = this._scope, t = this._selector, n = e.getAnimations({ subtree: !0 }), r = [], i = 0; i < n.length; i++) {
			var a = n[i].effect;
			a !== null && a.target === e && a.pseudoElement === t && r.push(n[i]);
		}
		return r;
	}, Np.prototype.getComputedStyle = function() {
		return getComputedStyle(this._scope, this._selector);
	};
	function Pp(e) {
		return {
			name: e,
			group: new Np("group", e),
			imagePair: new Np("image-pair", e),
			old: new Np("old", e),
			new: new Np("new", e)
		};
	}
	function Fp(e) {
		this._fragmentFiber = e, this._observers = this._eventListeners = null;
	}
	Fp.prototype.addEventListener = function(e, t, n) {
		var r = null, i = null;
		if (!(n != null && typeof n != "boolean" && (r = n.signal || null, r !== null && r.aborted))) {
			this._eventListeners === null && (this._eventListeners = []);
			var a = this._eventListeners;
			if (Bp(a, e, t, n) === -1) {
				var o = this, s = t;
				n != null && typeof n != "boolean" && !0 === n.once && (s = function(r) {
					o.removeEventListener(e, t, n), typeof t == "function" ? t.call(this, r) : t.handleEvent(r);
				}), r !== null && (i = o.removeEventListener.bind(o, e, t, n), r.addEventListener("abort", i, { once: !0 }), i = r.removeEventListener.bind(r, "abort", i)), r = Rp(n), a.push({
					type: e,
					listener: t,
					optionsOrUseCapture: n,
					attachedListener: s,
					cleanup: i
				}), h(this._fragmentFiber.child, !1, Ip, e, s, r);
			}
			this._eventListeners = a;
		}
	};
	function Ip(e, t, n, r) {
		return b(e).addEventListener(t, n, r), !1;
	}
	Fp.prototype.removeEventListener = function(e, t, n) {
		var r = this._eventListeners;
		if (r !== null && (t = Bp(r, e, t, n), t !== -1)) {
			var i = r[t];
			n = i.attachedListener;
			var a = i.cleanup;
			i = Rp(i.optionsOrUseCapture), h(this._fragmentFiber.child, !1, Lp, e, n, i), r.splice(t, 1), a !== null && a();
		}
	};
	function Lp(e, t, n, r) {
		return b(e).removeEventListener(t, n, r), !1;
	}
	function Rp(e) {
		return e != null && typeof e != "boolean" && (!0 === e.once || e.signal instanceof AbortSignal) ? {
			capture: e.capture,
			passive: e.passive
		} : e;
	}
	function zp(e) {
		return e == null ? "c=0" : typeof e == "boolean" ? "c=" + (e ? "1" : "0") : "c=" + (e.capture ? "1" : "0");
	}
	function Bp(e, t, n, r) {
		if (e.length === 0) return -1;
		r = zp(r);
		for (var i = 0; i < e.length; i++) {
			var a = e[i];
			if (a.type === t && a.listener === n && zp(a.optionsOrUseCapture) === r) return i;
		}
		return -1;
	}
	Fp.prototype.dispatchEvent = function(e) {
		var t = g(this._fragmentFiber);
		if (t === null) return !0;
		t = b(t);
		var n = this._eventListeners;
		if (n !== null && 0 < n.length || !e.bubbles) {
			var r = t.nodeType === 9 ? t.createComment("") : document.createTextNode("");
			if (n) for (var i = 0; i < n.length; i++) {
				var a = n[i];
				r.addEventListener(a.type, a.attachedListener, Rp(a.optionsOrUseCapture));
			}
			if (t.appendChild(r), e = r.dispatchEvent(e), n) for (i = 0; i < n.length; i++) a = n[i], r.removeEventListener(a.type, a.attachedListener, Rp(a.optionsOrUseCapture));
			return t.removeChild(r), e;
		}
		return t.dispatchEvent(e);
	}, Fp.prototype.focus = function(e) {
		h(this._fragmentFiber.child, !0, Vp, e, void 0, void 0);
	};
	function Vp(e, t) {
		return e.tag !== 6 && (e = b(e), pm(e, t));
	}
	Fp.prototype.focusLast = function(e) {
		var t = [];
		h(this._fragmentFiber.child, !0, Hp, t, void 0, void 0);
		for (var n = t.length - 1; 0 <= n && !Vp(t[n], e); n--);
	};
	function Hp(e, t) {
		return t.push(e), !1;
	}
	Fp.prototype.blur = function() {
		var e = g(this._fragmentFiber);
		e !== null && (e = b(e), e = lp(e).activeElement, e !== null && h(this._fragmentFiber.child, !1, Up, e, void 0, void 0));
	};
	function Up(e, t) {
		return e.tag !== 6 && (e = b(e), e === t || e.contains(t) ? (t.blur(), !0) : !1);
	}
	Fp.prototype.observeUsing = function(e) {
		this._observers === null && (this._observers = /* @__PURE__ */ new Set()), this._observers.add(e), h(this._fragmentFiber.child, !1, Wp, e, void 0, void 0);
	};
	function Wp(e, t) {
		return e.tag === 6 || (e = b(e), t.observe(e)), !1;
	}
	Fp.prototype.unobserveUsing = function(e) {
		var t = this._observers;
		if (t !== null && t.has(e)) {
			t.delete(e), h(this._fragmentFiber.child, !1, Gp, e, void 0, void 0);
			for (var n = t = 0; n < Kp.length; n++) {
				var r = Kp[n];
				r.fragmentInstance === this && r.observer === e ? e.unobserve(r.instance) : Kp[t++] = r;
			}
			Kp.length = t;
		}
	};
	function Gp(e, t) {
		return e.tag === 6 || (e = b(e), t.unobserve(e)), !1;
	}
	var Kp = [], qp = !1;
	function Jp(e, t, n) {
		Kp.push({
			fragmentInstance: e,
			observer: t,
			instance: n
		}), qp || (qp = !0, mm(function() {
			qp = !1;
			var e = Kp;
			Kp = [];
			for (var t = 0; t < e.length; t++) {
				var n = e[t];
				n.observer.unobserve(n.instance);
			}
		}));
	}
	Fp.prototype.getClientRects = function() {
		var e = [];
		return h(this._fragmentFiber.child, !1, Yp, e, void 0, void 0), e;
	};
	function Yp(e, t) {
		if (e.tag === 6) {
			e = e.stateNode;
			var n = e.ownerDocument.createRange();
			n.selectNodeContents(e), t.push.apply(t, n.getClientRects());
		} else e = b(e), t.push.apply(t, e.getClientRects());
		return !1;
	}
	Fp.prototype.getRootNode = function(e) {
		var t = g(this._fragmentFiber);
		return t === null ? this : b(t).getRootNode(e);
	}, Fp.prototype.compareDocumentPosition = function(e) {
		var t = g(this._fragmentFiber);
		if (t === null) return Node.DOCUMENT_POSITION_DISCONNECTED;
		var n = [];
		h(this._fragmentFiber.child, !1, Hp, n, void 0, void 0);
		var r = b(t);
		if (n.length === 0) {
			if (n = r, _(this._fragmentFiber)) {
				e: {
					for (t = this._fragmentFiber.return; t !== null;) {
						if (t.tag === 4) {
							t = t.stateNode.containerInfo;
							break e;
						}
						if (t.tag === 3 || t.tag === 5 || t.tag === 27) break;
						t = t.return;
					}
					t = null;
				}
				t != null && (n = t);
			}
			t = this._fragmentFiber;
			var i = r = n.compareDocumentPosition(e);
			return n === e ? i = Node.DOCUMENT_POSITION_CONTAINS : r & Node.DOCUMENT_POSITION_CONTAINED_BY && (n = v(t)[1], n === null ? i = Node.DOCUMENT_POSITION_PRECEDING : (e = b(n).compareDocumentPosition(e), i = e === 0 || e & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING)), i |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
		}
		t = b(n[0]), i = b(n[n.length - 1]);
		var a = _(this._fragmentFiber) ? t.parentElement : r;
		if (a == null) return Node.DOCUMENT_POSITION_DISCONNECTED;
		r = a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_CONTAINED_BY, a = a.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		var o = t.compareDocumentPosition(e), s = i.compareDocumentPosition(e), c = o & Node.DOCUMENT_POSITION_CONTAINED_BY || s & Node.DOCUMENT_POSITION_CONTAINED_BY;
		return s = r && a && o & Node.DOCUMENT_POSITION_FOLLOWING && s & Node.DOCUMENT_POSITION_PRECEDING, t = r && t === e || a && i === e || c || s ? Node.DOCUMENT_POSITION_CONTAINED_BY : !r && t === e || !a && i === e ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : o, t & Node.DOCUMENT_POSITION_DISCONNECTED || t & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || Xp(t, this._fragmentFiber, n[0], n[n.length - 1], e) ? t : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
	};
	function Xp(e, t, n, r, i) {
		var a = Ft(i);
		if (e & Node.DOCUMENT_POSITION_CONTAINED_BY) {
			if (n = !!a) e: {
				for (; a !== null;) {
					if (a.tag === 7 && (a === t || a.alternate === t)) {
						n = !0;
						break e;
					}
					a = a.return;
				}
				n = !1;
			}
			return n;
		}
		if (e & Node.DOCUMENT_POSITION_CONTAINS) {
			if (a === null) return a = i.ownerDocument, i === a || i === a.documentElement || i === a.body;
			e: {
				for (a = t, t = g(t); a !== null;) {
					if (!(a.tag !== 5 && a.tag !== 3 && a.tag !== 27 || a !== t && a.alternate !== t)) {
						a = !0;
						break e;
					}
					a = a.return;
				}
				a = !1;
			}
			return a;
		}
		return e & Node.DOCUMENT_POSITION_PRECEDING ? ((t = !!a) && !(t = a === n) && (t = E(n, a, T), t === null ? t = !1 : (h(t, !0, C, a, n), a = x, x = null, t = a !== null)), t) : e & Node.DOCUMENT_POSITION_FOLLOWING ? ((t = !!a) && !(t = a === r) && (t = E(r, a, T), t === null ? t = !1 : (h(t, !0, w, a, r), a = x, S = x = null, t = a !== null)), t) : !1;
	}
	function Zp(e, t) {
		var n = e.ownerDocument.createRange();
		n.selectNodeContents(e), e = n.getBoundingClientRect(), window.scrollTo(window.scrollX + e.left, t ? window.scrollY + e.top : window.scrollY + e.bottom - window.innerHeight);
	}
	Fp.prototype.scrollIntoView = function(e) {
		if (typeof e == "object") throw Error(s(566));
		var t = [];
		h(this._fragmentFiber.child, !1, Hp, t, void 0, void 0);
		var n = !1 !== e;
		if (t.length === 0) {
			var r = v(this._fragmentFiber);
			if (r = n ? r[1] || r[0] || g(this._fragmentFiber) : r[0] || r[1], r === null) return;
			if (r.tag === 6) {
				e = b(r), Zp(e, n);
				return;
			}
			if (r = b(r), r.nodeType !== 9) {
				if (r.nodeType === 11) {
					n = "host" in r ? r.host : null, n !== null && n.scrollIntoView(e);
					return;
				}
				r.scrollIntoView(e);
			}
		}
		for (r = n ? t.length - 1 : 0; r !== (n ? -1 : t.length);) {
			var i = t[r];
			i.tag === 6 ? (i = b(i), Zp(i, n)) : b(i).scrollIntoView(e), r += n ? -1 : 1;
		}
	};
	function Qp(e, t) {
		return e = b(e), $p(e, t), !1;
	}
	function $p(e, t) {
		e.reactFragments ??= /* @__PURE__ */ new Set(), e.reactFragments.add(t);
	}
	function em(e, t) {
		var n = t._eventListeners;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = n[r];
			e.addEventListener(i.type, i.attachedListener, Rp(i.optionsOrUseCapture));
		}
		e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(n) {
			for (var r = 0, i = 0; i < Kp.length; i++) {
				var a = Kp[i];
				(a.fragmentInstance !== t || a.observer !== n || a.instance !== e) && (Kp[r++] = a);
			}
			Kp.length = r, n.observe(e);
		}), $p(e, t));
	}
	function tm(e, t) {
		var n = t._eventListeners;
		if (n !== null) for (var r = 0; r < n.length; r++) {
			var i = n[r];
			e.removeEventListener(i.type, i.attachedListener, Rp(i.optionsOrUseCapture));
		}
		e.nodeType !== 3 && (n = t._observers, n !== null && n.forEach(function(n) {
			typeof n.rootMargin == "string" ? Jp(t, n, e) : n.unobserve(e);
		}), e.reactFragments != null && e.reactFragments.delete(t));
	}
	function nm(e) {
		var t = e.firstChild;
		for (t && t.nodeType === 10 && (t = t.nextSibling); t;) {
			var n = t;
			switch (t = t.nextSibling, n.nodeName) {
				case "HTML":
				case "HEAD":
				case "BODY":
					nm(n), Pt(n);
					continue;
				case "SCRIPT":
				case "STYLE": continue;
				case "LINK": if (n.rel.toLowerCase() === "stylesheet") continue;
			}
			e.removeChild(n);
		}
	}
	function rm(e, t, n, r) {
		for (; e.nodeType === 1;) {
			var i = n;
			if (e.nodeName.toLowerCase() !== t.toLowerCase()) {
				if (!r && (e.nodeName !== "INPUT" || e.type !== "hidden")) break;
			} else if (!r) {
				if (t === "input" && e.type === "hidden") {
					var a = i.name == null ? null : "" + i.name;
					if (i.type === "hidden" && e.getAttribute("name") === a) return e;
				} else return e;
			} else if (!e[Mt]) switch (t) {
				case "meta":
					if (!e.hasAttribute("itemprop")) break;
					return e;
				case "link":
					if (a = e.getAttribute("rel"), a === "stylesheet" && e.hasAttribute("data-precedence") || a !== i.rel || e.getAttribute("href") !== (i.href == null || i.href === "" ? null : i.href) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin) || e.getAttribute("title") !== (i.title == null ? null : i.title)) break;
					return e;
				case "style":
					if (e.hasAttribute("data-precedence")) break;
					return e;
				case "script":
					if (a = e.getAttribute("src"), (a !== (i.src == null ? null : i.src) || e.getAttribute("type") !== (i.type == null ? null : i.type) || e.getAttribute("crossorigin") !== (i.crossOrigin == null ? null : i.crossOrigin)) && a && e.hasAttribute("async") && !e.hasAttribute("itemprop")) break;
					return e;
				default: return e;
			}
			if (e = lm(e.nextSibling), e === null) break;
		}
		return null;
	}
	function im(e, t, n) {
		if (t === "") return null;
		for (; e.nodeType !== 3;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !n || (e = lm(e.nextSibling), e === null)) return null;
		return e;
	}
	function am(e, t) {
		for (; e.nodeType !== 8;) if ((e.nodeType !== 1 || e.nodeName !== "INPUT" || e.type !== "hidden") && !t || (e = lm(e.nextSibling), e === null)) return null;
		return e;
	}
	function om(e) {
		return e.data === "$?" || e.data === "$~";
	}
	function sm(e) {
		return e.data === "$!" || e.data === "$?" && e.ownerDocument.readyState !== "loading";
	}
	function cm(e, t) {
		var n = e.ownerDocument;
		if (e.data === "$~") e._reactRetry = t;
		else if (e.data !== "$?" || n.readyState !== "loading") t();
		else {
			var r = function() {
				t(), n.removeEventListener("DOMContentLoaded", r);
			};
			n.addEventListener("DOMContentLoaded", r), e._reactRetry = r;
		}
	}
	function lm(e) {
		for (; e != null; e = e.nextSibling) {
			var t = e.nodeType;
			if (t === 1 || t === 3) break;
			if (t === 8) {
				if (t = e.data, t === "$" || t === "$!" || t === "$?" || t === "$~" || t === "&" || t === "F!" || t === "F") break;
				if (t === "/$" || t === "/&") return null;
			}
		}
		return e;
	}
	var um = null;
	function dm(e) {
		e = e.nextSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "/$" || n === "/&") {
					if (t === 0) return lm(e.nextSibling);
					t--;
				} else n !== "$" && n !== "$!" && n !== "$?" && n !== "$~" && n !== "&" || t++;
			}
			e = e.nextSibling;
		}
		return null;
	}
	function fm(e) {
		e = e.previousSibling;
		for (var t = 0; e;) {
			if (e.nodeType === 8) {
				var n = e.data;
				if (n === "$" || n === "$!" || n === "$?" || n === "$~" || n === "&") {
					if (t === 0) return e;
					t--;
				} else n !== "/$" && n !== "/&" || t++;
			}
			e = e.previousSibling;
		}
		return null;
	}
	function pm(e, t) {
		function n() {
			r = !0;
		}
		if (e.ownerDocument.activeElement === e) return !0;
		var r = !1;
		try {
			e.ownerDocument.addEventListener("focus", n, !0), (e.focus || HTMLElement.prototype.focus).call(e, t);
		} finally {
			e.ownerDocument.removeEventListener("focus", n, !0);
		}
		return r;
	}
	function mm(e) {
		yp(function() {
			yp(function(t) {
				return e(t);
			});
		});
	}
	function hm(e, t, n) {
		switch (t = lp(n), e) {
			case "html":
				if (e = t.documentElement, !e) throw Error(s(452));
				return e;
			case "head":
				if (e = t.head, !e) throw Error(s(453));
				return e;
			case "body":
				if (e = t.body, !e) throw Error(s(454));
				return e;
			default: throw Error(s(451));
		}
	}
	function gm(e, t, n) {
		for (var r in n) {
			var i = n[r];
			n.hasOwnProperty(r) && i != null && $(e, t, r, null, rp, i);
		}
		n.dangerouslySetInnerHTML != null && (e.textContent = ""), e.onclick === xn && (e.onclick = null), Pt(e);
	}
	function _m(e) {
		for (var t = e.attributes; t.length;) e.removeAttributeNode(t[0]);
		Pt(e);
	}
	var vm = /* @__PURE__ */ new Map(), ym = /* @__PURE__ */ new Set();
	function bm(e) {
		if (typeof e.getRootNode == "function") {
			var t = e.getRootNode();
			if (t.nodeType === 9 || t.nodeType === 11) return t;
		}
		return e.nodeType === 9 ? e : e.ownerDocument;
	}
	var xm = P.d;
	P.d = {
		f: Sm,
		r: Cm,
		D: Em,
		C: Dm,
		L: Om,
		m: km,
		X: jm,
		S: Am,
		M: Mm
	};
	function Sm() {
		var e = xm.f(), t = zd();
		return e || t;
	}
	function Cm(e) {
		var t = It(e);
		t !== null && t.tag === 5 && t.type === "form" ? ac(t) : xm.r(e);
	}
	var wm = typeof document > "u" ? null : document;
	function Tm(e, t, n) {
		var r = wm;
		if (r && typeof t == "string" && t) {
			var i = on(t);
			i = "link[rel=\"" + e + "\"][href=\"" + i + "\"]", typeof n == "string" && (i += "[crossorigin=\"" + n + "\"]"), ym.has(i) || (ym.add(i), e = {
				rel: e,
				crossOrigin: n,
				href: t
			}, r.querySelector(i) === null && (t = r.createElement("link"), np(t, "link", e), zt(t), r.head.appendChild(t)));
		}
	}
	function Em(e) {
		xm.D(e), Tm("dns-prefetch", e, null);
	}
	function Dm(e, t) {
		xm.C(e, t), Tm("preconnect", e, t);
	}
	function Om(e, t, n) {
		xm.L(e, t, n);
		var r = wm;
		if (r && e && t) {
			var i = "link[rel=\"preload\"][as=\"" + on(t) + "\"]";
			t === "image" && n && n.imageSrcSet ? (i += "[imagesrcset=\"" + on(n.imageSrcSet) + "\"]", typeof n.imageSizes == "string" && (i += "[imagesizes=\"" + on(n.imageSizes) + "\"]")) : i += "[href=\"" + on(e) + "\"]";
			var a = i;
			switch (t) {
				case "style":
					a = Pm(e);
					break;
				case "script": a = Rm(e);
			}
			if (!(vm.has(a) || (e = D({
				rel: "preload",
				href: t === "image" && n && n.imageSrcSet ? void 0 : e,
				as: t
			}, n), vm.set(a, e), r.querySelector(i) !== null || t === "style" && r.querySelector(Fm(a)) || t === "script" && r.querySelector(zm(a))))) {
				var o = r.createElement("link");
				np(o, "link", e), t === "style" && (o[Nt] = !0, o.onload = o.onerror = function() {
					Bt(o);
				}), zt(o), r.head.appendChild(o);
			}
		}
	}
	function km(e, t) {
		xm.m(e, t);
		var n = wm;
		if (n && e) {
			var r = t && typeof t.as == "string" ? t.as : "script", i = "link[rel=\"modulepreload\"][as=\"" + on(r) + "\"][href=\"" + on(e) + "\"]", a = i;
			switch (r) {
				case "audioworklet":
				case "paintworklet":
				case "serviceworker":
				case "sharedworker":
				case "worker":
				case "script": a = Rm(e);
			}
			if (!vm.has(a) && (e = D({
				rel: "modulepreload",
				href: e
			}, t), vm.set(a, e), n.querySelector(i) === null)) {
				switch (r) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": if (n.querySelector(zm(a))) return;
				}
				r = n.createElement("link"), np(r, "link", e), zt(r), n.head.appendChild(r);
			}
		}
	}
	function Am(e, t, n) {
		xm.S(e, t, n);
		var r = wm;
		if (r && e) {
			var i = Rt(r).hoistableStyles, a = Pm(e);
			t ||= "default";
			var o = i.get(a);
			if (!o) {
				var s = {
					loading: 0,
					preload: null
				};
				if (o = r.querySelector(Fm(a))) s.loading = 5;
				else {
					e = D({
						rel: "stylesheet",
						href: e,
						"data-precedence": t
					}, n), (n = vm.get(a)) && Hm(e, n);
					var c = o = r.createElement("link");
					zt(c), np(c, "link", e), c._p = new Promise(function(e, t) {
						c.onload = e, c.onerror = t;
					}), c.addEventListener("load", function() {
						s.loading |= 1;
					}), c.addEventListener("error", function() {
						s.loading |= 2;
					}), s.loading |= 4, Vm(o, t, r);
				}
				o = {
					type: "stylesheet",
					instance: o,
					count: 1,
					state: s
				}, i.set(a, o);
			}
		}
	}
	function jm(e, t) {
		xm.X(e, t);
		var n = wm;
		if (n && e) {
			var r = Rt(n).hoistableScripts, i = Rm(e), a = r.get(i);
			a || (a = n.querySelector(zm(i)), a || (e = D({
				src: e,
				async: !0
			}, t), (t = vm.get(i)) && Um(e, t), a = n.createElement("script"), zt(a), np(a, "link", e), n.head.appendChild(a)), a = {
				type: "script",
				instance: a,
				count: 1,
				state: null
			}, r.set(i, a));
		}
	}
	function Mm(e, t) {
		xm.M(e, t);
		var n = wm;
		if (n && e) {
			var r = Rt(n).hoistableScripts, i = Rm(e), a = r.get(i);
			a || (a = n.querySelector(zm(i)), a || (e = D({
				src: e,
				async: !0,
				type: "module"
			}, t), (t = vm.get(i)) && Um(e, t), a = n.createElement("script"), zt(a), np(a, "link", e), n.head.appendChild(a)), a = {
				type: "script",
				instance: a,
				count: 1,
				state: null
			}, r.set(i, a));
		}
	}
	function Nm(e, t, n, r) {
		var i = (i = Te.current) ? bm(i) : null;
		if (!i) throw Error(s(446));
		switch (e) {
			case "meta":
			case "title": return null;
			case "style": return typeof n.precedence == "string" && typeof n.href == "string" ? (n = Pm(n.href), t = Rt(i).hoistableStyles, r = t.get(n), r || (r = {
				type: "style",
				instance: null,
				count: 0,
				state: null
			}, t.set(n, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			case "link":
				if (n.rel === "stylesheet" && typeof n.href == "string" && typeof n.precedence == "string") {
					e = Pm(n.href);
					var a = Rt(i).hoistableStyles, o = a.get(e);
					if (o || (i = i.ownerDocument || i, o = {
						type: "stylesheet",
						instance: null,
						count: 0,
						state: {
							loading: 0,
							preload: null
						}
					}, a.set(e, o), (a = i.querySelector(Fm(e))) ? a._p || (o.instance = a, o.state.loading = 5) : (a = vm.get(e), a || (a = {
						rel: "preload",
						as: "style",
						href: n.href,
						crossOrigin: n.crossOrigin,
						integrity: n.integrity,
						media: n.media,
						hrefLang: n.hrefLang,
						referrerPolicy: n.referrerPolicy
					}, vm.set(e, a)), Lm(i, e, a, o.state))), t && r === null) throw Error(s(528, ""));
					return o;
				}
				if (t && r !== null) throw Error(s(529, ""));
				return null;
			case "script": return t = n.async, n = n.src, typeof n == "string" && t && typeof t != "function" && typeof t != "symbol" ? (n = Rm(n), t = Rt(i).hoistableScripts, r = t.get(n), r || (r = {
				type: "script",
				instance: null,
				count: 0,
				state: null
			}, t.set(n, r)), r) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			default: throw Error(s(444, e));
		}
	}
	function Pm(e) {
		return "href=\"" + on(e) + "\"";
	}
	function Fm(e) {
		return "link[rel=\"stylesheet\"][" + e + "]";
	}
	function Im(e) {
		return D({}, e, {
			"data-precedence": e.precedence,
			precedence: null
		});
	}
	function Lm(e, t, n, r) {
		if (t = e.querySelector("link[rel=\"preload\"][as=\"style\"][" + t + "]")) {
			if (!0 !== t[Nt]) {
				r.loading = 1;
				return;
			}
		} else t = e.createElement("link"), t[Nt] = !0, t.onload = t.onerror = Bt.bind(null, t), np(t, "link", n), zt(t), e.head.appendChild(t);
		r.preload = t, t.addEventListener("load", function() {
			return r.loading |= 1;
		}), t.addEventListener("error", function() {
			return r.loading |= 2;
		});
	}
	function Rm(e) {
		return "[src=\"" + on(e) + "\"]";
	}
	function zm(e) {
		return "script[async]" + e;
	}
	function Bm(e, t, n) {
		if (t.count++, t.instance === null) switch (t.type) {
			case "style":
				var r = e.querySelector("style[data-href~=\"" + on(n.href) + "\"]");
				if (r) return t.instance = r, zt(r), r;
				var i = D({}, n, {
					"data-href": n.href,
					"data-precedence": n.precedence,
					href: null,
					precedence: null
				});
				return r = (e.ownerDocument || e).createElement("style"), zt(r), np(r, "style", i), Vm(r, n.precedence, e), t.instance = r;
			case "stylesheet":
				i = Pm(n.href);
				var a = e.querySelector(Fm(i));
				if (a) return t.state.loading |= 4, t.instance = a, zt(a), a;
				r = Im(n), (i = vm.get(i)) && Hm(r, i), a = (e.ownerDocument || e).createElement("link"), zt(a);
				var o = a;
				return o._p = new Promise(function(e, t) {
					o.onload = e, o.onerror = t;
				}), np(a, "link", r), t.state.loading |= 4, Vm(a, n.precedence, e), t.instance = a;
			case "script": return a = Rm(n.src), (i = e.querySelector(zm(a))) ? (t.instance = i, zt(i), i) : (r = n, (i = vm.get(a)) && (r = D({}, n), Um(r, i)), e = e.ownerDocument || e, i = e.createElement("script"), zt(i), np(i, "link", r), e.head.appendChild(i), t.instance = i);
			case "void": return null;
			default: throw Error(s(443, t.type));
		}
		else t.type === "stylesheet" && !(t.state.loading & 4) && (r = t.instance, t.state.loading |= 4, Vm(r, n.precedence, e));
		return t.instance;
	}
	function Vm(e, t, n) {
		for (var r = n.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), i = r.length ? r[r.length - 1] : null, a = i, o = 0; o < r.length; o++) {
			var s = r[o];
			if (s.dataset.precedence === t) a = s;
			else if (a !== i) break;
		}
		a ? a.parentNode.insertBefore(e, a.nextSibling) : (t = n.nodeType === 9 ? n.head : n, t.insertBefore(e, t.firstChild));
	}
	function Hm(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.title ??= t.title;
	}
	function Um(e, t) {
		e.crossOrigin ??= t.crossOrigin, e.referrerPolicy ??= t.referrerPolicy, e.integrity ??= t.integrity;
	}
	var Wm = null;
	function Gm(e, t, n) {
		if (Wm === null) {
			var r = /* @__PURE__ */ new Map(), i = Wm = /* @__PURE__ */ new Map();
			i.set(n, r);
		} else i = Wm, r = i.get(n), r || (r = /* @__PURE__ */ new Map(), i.set(n, r));
		if (r.has(e)) return r;
		for (r.set(e, null), n = n.getElementsByTagName(e), i = 0; i < n.length; i++) {
			var a = n[i];
			if (!(a[Mt] || a[Tt] || e === "link" && a.getAttribute("rel") === "stylesheet") && a.namespaceURI !== "http://www.w3.org/2000/svg") {
				var o = a.getAttribute(t) || "";
				o = e + o;
				var s = r.get(o);
				s ? s.push(a) : r.set(o, [a]);
			}
		}
		return r;
	}
	function Km(e, t, n) {
		e = e.ownerDocument || e, e.head.insertBefore(n, t === "title" ? e.querySelector("head > title") : null);
	}
	function qm(e, t, n) {
		if (n === 1 || t.itemProp != null) return !1;
		switch (e) {
			case "meta":
			case "title": return !0;
			case "style":
				if (typeof t.precedence != "string" || typeof t.href != "string" || t.href === "") break;
				return !0;
			case "link":
				if (typeof t.rel != "string" || typeof t.href != "string" || t.href === "" || t.onLoad || t.onError) break;
				return t.rel !== "stylesheet" || (e = t.disabled, typeof t.precedence == "string" && e == null);
			case "script": if (t.async && typeof t.async != "function" && typeof t.async != "symbol" && !t.onLoad && !t.onError && t.src && typeof t.src == "string") return !0;
		}
		return !1;
	}
	function Jm(e, t) {
		return e === "img" && t.src != null && t.src !== "" && t.onLoad == null && t.loading !== "lazy";
	}
	function Ym(e) {
		return !(e.type === "stylesheet" && !(e.state.loading & 3));
	}
	function Xm(e) {
		return (e.width || 100) * (e.height || 100) * (typeof devicePixelRatio == "number" ? devicePixelRatio : 1) * .25;
	}
	function Zm(e, t) {
		typeof t.decode == "function" && (e.imgCount++, t.complete || (e.imgBytes += Xm(t), e.suspenseyImages.push(t)), e = rh.bind(e), t.decode().then(e, e));
	}
	function Qm(e, t, n, r) {
		if (n.type === "stylesheet" && (typeof r.media != "string" || !1 !== matchMedia(r.media).matches) && !(n.state.loading & 4)) {
			if (n.instance === null) {
				var i = Pm(r.href), a = t.querySelector(Fm(i));
				if (a) {
					t = a._p, typeof t == "object" && t && typeof t.then == "function" && (e.count++, e = nh.bind(e), t.then(e, e)), n.state.loading |= 4, n.instance = a, zt(a);
					return;
				}
				a = t.ownerDocument || t, r = Im(r), (i = vm.get(i)) && Hm(r, i), a = a.createElement("link"), zt(a);
				var o = a;
				o._p = new Promise(function(e, t) {
					o.onload = e, o.onerror = t;
				}), np(a, "link", r), n.instance = a;
			}
			e.stylesheets === null && (e.stylesheets = /* @__PURE__ */ new Map()), e.stylesheets.set(n, t), (t = n.state.preload) && !(n.state.loading & 3) && (e.count++, n = nh.bind(e), t.addEventListener("load", n), t.addEventListener("error", n));
		}
	}
	var $m = 0;
	function eh(e, t) {
		return e.stylesheets && e.count === 0 && ah(e, e.stylesheets), 0 < e.count || 0 < e.imgCount ? function(n) {
			var r = setTimeout(function() {
				if (e.stylesheets && ah(e, e.stylesheets), e.unsuspend) {
					var t = e.unsuspend;
					e.unsuspend = null, t();
				}
			}, 6e4 + t);
			0 < e.imgBytes && $m === 0 && ($m = 62500 * op());
			var i = setTimeout(function() {
				if (e.waitingForImages = !1, e.count === 0 && (e.stylesheets && ah(e, e.stylesheets), e.unsuspend)) {
					var t = e.unsuspend;
					e.unsuspend = null, t();
				}
			}, (e.imgBytes > $m ? 50 : 800) + t);
			return e.unsuspend = n, function() {
				e.unsuspend = null, clearTimeout(r), clearTimeout(i);
			};
		} : null;
	}
	function th(e) {
		if (e.count === 0 && (e.imgCount === 0 || !e.waitingForImages)) {
			if (e.stylesheets) ah(e, e.stylesheets);
			else if (e.unsuspend) {
				var t = e.unsuspend;
				e.unsuspend = null, t();
			}
		}
	}
	function nh() {
		this.count--, th(this);
	}
	function rh() {
		this.imgCount--, th(this);
	}
	var ih = null;
	function ah(e, t) {
		e.stylesheets = null, e.unsuspend !== null && (e.count++, ih = /* @__PURE__ */ new Map(), t.forEach(oh, e), ih = null, nh.call(e));
	}
	function oh(e, t) {
		if (!(t.state.loading & 4)) {
			var n = ih.get(e);
			if (n) var r = n.get(null);
			else {
				n = /* @__PURE__ */ new Map(), ih.set(e, n);
				for (var i = e.querySelectorAll("link[data-precedence],style[data-precedence]"), a = 0; a < i.length; a++) {
					var o = i[a];
					(o.nodeName === "LINK" || o.getAttribute("media") !== "not all") && (n.set(o.dataset.precedence, o), r = o);
				}
				r && n.set(null, r);
			}
			i = t.instance, o = i.getAttribute("data-precedence"), a = n.get(o) || r, a === r && n.set(null, i), n.set(o, i), this.count++, r = nh.bind(this), i.addEventListener("load", r), i.addEventListener("error", r), a ? a.parentNode.insertBefore(i, a.nextSibling) : (e = e.nodeType === 9 ? e.head : e, e.insertBefore(i, e.firstChild)), t.state.loading |= 4;
		}
	}
	var sh = {
		$$typeof: ne,
		Provider: null,
		Consumer: null,
		_currentValue: ve,
		_currentValue2: ve,
		_threadCount: 0
	};
	function ch(e, t, n, r, i, a, o, s, c) {
		this.tag = 1, this.containerInfo = e, this.pingCache = this.current = this.pendingChildren = null, this.timeoutHandle = -1, this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null, this.callbackPriority = 0, this.expirationTimes = mt(-1), this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0, this.entanglements = mt(0), this.hiddenUpdates = mt(null), this.identifierPrefix = r, this.onUncaughtError = i, this.onCaughtError = a, this.onRecoverableError = o, this.pooledCache = null, this.pooledCacheLanes = 0, this.formState = c, this.transitionTypes = null, this.incompleteTransitions = /* @__PURE__ */ new Map();
	}
	function lh(e, t, n, r, i, a, o, s, c, l, u, d) {
		return e = new ch(e, t, n, o, c, l, u, d, s), t = 1, !0 === a && (t |= 24), a = Fi(3, null, null, t), e.current = a, a.stateNode = e, t = Pa(), t.refCount++, e.pooledCache = t, t.refCount++, a.memoizedState = {
			element: r,
			isDehydrated: n,
			cache: t
		}, _o(a), e;
	}
	function uh(e) {
		return e ? e = Ni : Ni;
	}
	function dh(e, t, n, r, i, a) {
		i = uh(i), r.context === null ? r.context = i : r.pendingContext = i, r = yo(t), r.payload = { element: n }, a = a === void 0 ? null : a, a !== null && (r.callback = a), n = bo(e, r, t), n !== null && (Pd(n, e, t), xo(n, e, t));
	}
	function fh(e, t) {
		if (e = e.memoizedState, e !== null && e.dehydrated !== null) {
			var n = e.retryLane;
			e.retryLane = n !== 0 && n < t ? n : t;
		}
	}
	function ph(e, t) {
		fh(e, t), (e = e.alternate) && fh(e, t);
	}
	function mh(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = Ai(e, 67108864);
			t !== null && Pd(t, e, 67108864), ph(e, 67108864);
		}
	}
	function hh(e) {
		if (e.tag === 13 || e.tag === 31) {
			var t = jd();
			t = bt(t);
			var n = Ai(e, t);
			n !== null && Pd(n, e, t), ph(e, t);
		}
	}
	var gh = !0;
	function _h(e, t, n, r) {
		var i = N.T;
		N.T = null;
		var a = P.p;
		try {
			P.p = 2, yh(e, t, n, r);
		} finally {
			P.p = a, N.T = i;
		}
	}
	function vh(e, t, n, r) {
		var i = N.T;
		N.T = null;
		var a = P.p;
		try {
			P.p = 8, yh(e, t, n, r);
		} finally {
			P.p = a, N.T = i;
		}
	}
	function yh(e, t, n, r) {
		if (gh) {
			var i = bh(r);
			if (i === null) Kf(e, t, r, xh, n), Mh(e, r);
			else if (Ph(i, e, t, n, r)) r.stopPropagation();
			else if (Mh(e, r), t & 4 && -1 < jh.indexOf(e)) {
				for (; i !== null;) {
					var a = It(i);
					if (a !== null) switch (a.tag) {
						case 3:
							if (a = a.stateNode, a.current.memoizedState.isDehydrated) {
								var o = ct(a.pendingLanes);
								if (o !== 0) {
									var s = a;
									for (s.pendingLanes |= 2, s.entangledLanes |= 2; o;) {
										var c = 1 << 31 - tt(o);
										s.entanglements[1] |= c, o &= ~c;
									}
									Ef(a), !(W & 6) && (_d = Ue() + 500, Df(0, !1));
								}
							}
							break;
						case 31:
						case 13: s = Ai(a, 2), s !== null && Pd(s, a, 2), zd(), ph(a, 2);
					}
					if (a = bh(r), a === null && Kf(e, t, r, xh, n), a === i) break;
					i = a;
				}
				i !== null && r.stopPropagation();
			} else Kf(e, t, r, null, n);
		}
	}
	function bh(e) {
		return e = Cn(e), Sh(e);
	}
	var xh = null;
	function Sh(e) {
		if (xh = null, e = Ft(e), e !== null) {
			var t = l(e);
			if (t === null) e = null;
			else {
				var n = t.tag;
				if (n === 13) {
					if (e = u(t), e !== null) return e;
					e = null;
				} else if (n === 31) {
					if (e = d(t), e !== null) return e;
					e = null;
				} else if (n === 3) {
					if (t.stateNode.current.memoizedState.isDehydrated) return t.tag === 3 ? t.stateNode.containerInfo : null;
					e = null;
				} else t !== e && (e = null);
			}
		}
		return xh = e, null;
	}
	function Ch(e) {
		switch (e) {
			case "beforetoggle":
			case "cancel":
			case "click":
			case "close":
			case "contextmenu":
			case "copy":
			case "cut":
			case "auxclick":
			case "dblclick":
			case "dragend":
			case "dragstart":
			case "drop":
			case "focusin":
			case "focusout":
			case "input":
			case "invalid":
			case "keydown":
			case "keypress":
			case "keyup":
			case "mousedown":
			case "mouseup":
			case "paste":
			case "pause":
			case "play":
			case "pointercancel":
			case "pointerdown":
			case "pointerup":
			case "ratechange":
			case "reset":
			case "seeked":
			case "submit":
			case "toggle":
			case "touchcancel":
			case "touchend":
			case "touchstart":
			case "volumechange":
			case "change":
			case "selectionchange":
			case "textInput":
			case "compositionstart":
			case "compositionend":
			case "compositionupdate":
			case "beforeblur":
			case "afterblur":
			case "beforeinput":
			case "blur":
			case "fullscreenchange":
			case "fullscreenerror":
			case "focus":
			case "hashchange":
			case "popstate":
			case "select":
			case "selectstart": return 2;
			case "drag":
			case "dragenter":
			case "dragexit":
			case "dragleave":
			case "dragover":
			case "mousemove":
			case "mouseout":
			case "mouseover":
			case "pointermove":
			case "pointerout":
			case "pointerover":
			case "resize":
			case "scroll":
			case "touchmove":
			case "wheel":
			case "mouseenter":
			case "mouseleave":
			case "pointerenter":
			case "pointerleave": return 8;
			case "message": switch (We()) {
				case Ge: return 2;
				case Ke: return 8;
				case qe:
				case Je: return 32;
				case Ye: return 268435456;
				default: return 32;
			}
			default: return 32;
		}
	}
	var wh = !1, Th = null, Eh = null, Dh = null, Oh = /* @__PURE__ */ new Map(), kh = /* @__PURE__ */ new Map(), Ah = [], jh = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
	function Mh(e, t) {
		switch (e) {
			case "focusin":
			case "focusout":
				Th = null;
				break;
			case "dragenter":
			case "dragleave":
				Eh = null;
				break;
			case "mouseover":
			case "mouseout":
				Dh = null;
				break;
			case "pointerover":
			case "pointerout":
				Oh.delete(t.pointerId);
				break;
			case "gotpointercapture":
			case "lostpointercapture": kh.delete(t.pointerId);
		}
	}
	function Nh(e, t, n, r, i, a) {
		return e === null || e.nativeEvent !== a ? (e = {
			blockedOn: t,
			domEventName: n,
			eventSystemFlags: r,
			nativeEvent: a,
			targetContainers: [i]
		}, t !== null && (t = It(t), t !== null && mh(t)), e) : (e.eventSystemFlags |= r, t = e.targetContainers, i !== null && t.indexOf(i) === -1 && t.push(i), e);
	}
	function Ph(e, t, n, r, i) {
		switch (t) {
			case "focusin": return Th = Nh(Th, e, t, n, r, i), !0;
			case "dragenter": return Eh = Nh(Eh, e, t, n, r, i), !0;
			case "mouseover": return Dh = Nh(Dh, e, t, n, r, i), !0;
			case "pointerover":
				var a = i.pointerId;
				return Oh.set(a, Nh(Oh.get(a) || null, e, t, n, r, i)), !0;
			case "gotpointercapture": return a = i.pointerId, kh.set(a, Nh(kh.get(a) || null, e, t, n, r, i)), !0;
		}
		return !1;
	}
	function Fh(e) {
		var t = Ft(e.target);
		if (t !== null) {
			var n = l(t);
			if (n !== null) {
				if (t = n.tag, t === 13) {
					if (t = u(n), t !== null) {
						e.blockedOn = t, Ct(e.priority, function() {
							hh(n);
						});
						return;
					}
				} else if (t === 31) {
					if (t = d(n), t !== null) {
						e.blockedOn = t, Ct(e.priority, function() {
							hh(n);
						});
						return;
					}
				} else if (t === 3 && n.stateNode.current.memoizedState.isDehydrated) {
					e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
					return;
				}
			}
		}
		e.blockedOn = null;
	}
	function Ih(e) {
		if (e.blockedOn !== null) return !1;
		for (var t = e.targetContainers; 0 < t.length;) {
			var n = bh(e.nativeEvent);
			if (n === null) {
				n = e.nativeEvent;
				var r = new n.constructor(n.type, n);
				Sn = r, n.target.dispatchEvent(r), Sn = null;
			} else return t = It(n), t !== null && mh(t), e.blockedOn = n, !1;
			t.shift();
		}
		return !0;
	}
	function Lh(e, t, n) {
		Ih(e) && n.delete(t);
	}
	function Rh() {
		wh = !1, Th !== null && Ih(Th) && (Th = null), Eh !== null && Ih(Eh) && (Eh = null), Dh !== null && Ih(Dh) && (Dh = null), Oh.forEach(Lh), kh.forEach(Lh);
	}
	function zh(e, n) {
		e.blockedOn === n && (e.blockedOn = null, wh || (wh = !0, t.unstable_scheduleCallback(t.unstable_NormalPriority, Rh)));
	}
	var Bh = null;
	function Vh(e) {
		Bh !== e && (Bh = e, t.unstable_scheduleCallback(t.unstable_NormalPriority, function() {
			Bh === e && (Bh = null);
			for (var t = 0; t < e.length; t += 3) {
				var n = e[t], r = e[t + 1], i = e[t + 2];
				if (typeof r != "function") {
					if (Sh(r || n) === null) continue;
					break;
				}
				var a = It(n);
				a !== null && (e.splice(t, 3), t -= 3, rc(a, {
					pending: !0,
					data: i,
					method: n.method,
					action: r
				}, r, i));
			}
		}));
	}
	function Hh(e) {
		function t(t) {
			return zh(t, e);
		}
		Th !== null && zh(Th, e), Eh !== null && zh(Eh, e), Dh !== null && zh(Dh, e), Oh.forEach(t), kh.forEach(t);
		for (var n = 0; n < Ah.length; n++) {
			var r = Ah[n];
			r.blockedOn === e && (r.blockedOn = null);
		}
		for (; 0 < Ah.length && (n = Ah[0], n.blockedOn === null);) Fh(n), n.blockedOn === null && Ah.shift();
		if (n = (e.ownerDocument || e).$$reactFormReplay, n != null) for (r = 0; r < n.length; r += 3) {
			var i = n[r], a = n[r + 1], o = i[Et] || null;
			if (typeof a == "function") o || Vh(n);
			else if (o) {
				var s = null;
				if (a && a.hasAttribute("formAction")) {
					if (i = a, o = a[Et] || null) s = o.formAction;
					else if (Sh(i) !== null) continue;
				} else s = o.action;
				typeof s == "function" ? n[r + 1] = s : (n.splice(r, 3), r -= 3), Vh(n);
			}
		}
	}
	function Uh() {
		function e(e) {
			e.canIntercept && e.info === "react-transition" && e.intercept({
				handler: function() {
					return new Promise(function(e) {
						return i = e;
					});
				},
				focusReset: "manual",
				scroll: "manual"
			});
		}
		function t() {
			i !== null && (i(), i = null), r || setTimeout(n, 20);
		}
		function n() {
			if (!r && !navigation.transition) {
				var e = navigation.currentEntry;
				e && e.url != null && navigation.navigate(e.url, {
					state: e.getState(),
					info: "react-transition",
					history: "replace"
				});
			}
		}
		if (typeof navigation == "object") {
			var r = !1, i = null;
			return navigation.addEventListener("navigate", e), navigation.addEventListener("navigatesuccess", t), navigation.addEventListener("navigateerror", t), setTimeout(n, 100), function() {
				r = !0, navigation.removeEventListener("navigate", e), navigation.removeEventListener("navigatesuccess", t), navigation.removeEventListener("navigateerror", t), i !== null && (i(), i = null);
			};
		}
	}
	function Wh(e) {
		this._internalRoot = e;
	}
	Gh.prototype.render = Wh.prototype.render = function(e) {
		var t = this._internalRoot;
		if (t === null) throw Error(s(409));
		dh(t.current, jd(), e, t, null, null);
	}, Gh.prototype.unmount = Wh.prototype.unmount = function() {
		var e = this._internalRoot;
		if (e !== null) {
			this._internalRoot = null;
			var t = e.containerInfo;
			dh(e.current, 2, null, e, null, null), zd(), t[Dt] = null;
		}
	};
	function Gh(e) {
		this._internalRoot = e;
	}
	Gh.prototype.unstable_scheduleHydration = function(e) {
		if (e) {
			var t = St();
			e = {
				blockedOn: null,
				target: e,
				priority: t
			};
			for (var n = 0; n < Ah.length && t !== 0 && t < Ah[n].priority; n++);
			Ah.splice(n, 0, e), n === 0 && Fh(e);
		}
	};
	var Kh = r.version;
	if (Kh !== "19.3.1") throw Error(s(527, Kh, "19.3.1"));
	P.findDOMNode = function(e) {
		var t = e._reactInternals;
		if (t === void 0) throw typeof e.render == "function" ? Error(s(188)) : (e = Object.keys(e).join(","), Error(s(268, e)));
		return e = p(t), e = e === null ? null : m(e), e = e === null ? null : e.stateNode;
	};
	var qh = {
		bundleType: 0,
		version: "19.3.1",
		rendererPackageName: "react-dom",
		currentDispatcherRef: N,
		reconcilerVersion: "19.3.1"
	};
	if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
		var Jh = __REACT_DEVTOOLS_GLOBAL_HOOK__;
		if (!Jh.isDisabled && Jh.supportsFiber) try {
			Qe = Jh.inject(qh), $e = Jh;
		} catch {}
	}
	e.createRoot = function(e, t) {
		if (!c(e)) throw Error(s(299));
		var n = !1, r = "", i = Ec, a = Dc, o = Oc;
		return t != null && (!0 === t.unstable_strictMode && (n = !0), t.identifierPrefix !== void 0 && (r = t.identifierPrefix), t.onUncaughtError !== void 0 && (i = t.onUncaughtError), t.onCaughtError !== void 0 && (a = t.onCaughtError), t.onRecoverableError !== void 0 && (o = t.onRecoverableError)), t = lh(e, 1, !1, null, null, n, r, null, i, a, o, Uh), e[Dt] = t.current, Wf(e), new Wh(t);
	};
})), c = /* @__PURE__ */ e(((e, t) => {
	function n() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u" && typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE == "function") try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n);
		} catch (e) {
			console.error(e);
		}
	}
	n(), t.exports = s();
})), l = /* @__PURE__ */ e(((e) => {
	var t = Symbol.for("react.transitional.element");
	function n(e, n, r) {
		var i = null;
		if (r !== void 0 && (i = "" + r), n.key !== void 0 && (i = "" + n.key), "key" in n) for (var a in r = {}, n) a !== "key" && (r[a] = n[a]);
		else r = n;
		return n = r.ref, {
			$$typeof: t,
			type: e,
			key: i,
			ref: n === void 0 ? null : n,
			props: r
		};
	}
	e.Fragment = Symbol.for("react.fragment"), e.jsx = n, e.jsxs = n;
})), u = /* @__PURE__ */ e(((e, t) => {
	t.exports = l();
})), d = i(), f = c(), p = u();
function m({ name: e, className: t }) {
	return /* @__PURE__ */ (0, p.jsx)("span", {
		className: `icon-wrap ${t ?? ""}`,
		"aria-hidden": "true",
		children: /* @__PURE__ */ (0, p.jsx)("ha-icon", { icon: `mdi:${e}` })
	});
}
// src/Logo.tsx
var h = "<defs><linearGradient id=\"hl-mark-g\" x1=\"0\" y1=\"0\" x2=\"0.35\" y2=\"1\"><stop offset=\"0\" stop-color=\"#FFB547\"/><stop offset=\"1\" stop-color=\"#FF5A1F\"/></linearGradient></defs><polygon points=\"256,62 452,222 452,446 60,446 60,222\" fill=\"url(#hl-mark-g)\" stroke=\"url(#hl-mark-g)\" stroke-width=\"56\" stroke-linejoin=\"round\"/><path d=\"M17.66 11.2C17.43 10.9 17.15 10.64 16.89 10.38C16.22 9.78 15.46 9.35 14.82 8.72C13.33 7.26 13 4.85 13.95 3C13 3.23 12.17 3.75 11.46 4.32C8.87 6.4 7.85 10.07 9.07 13.22C9.11 13.32 9.15 13.42 9.15 13.55C9.15 13.77 9 13.97 8.8 14.05C8.57 14.15 8.33 14.09 8.14 13.93C8.08 13.88 8.04 13.83 8 13.76C6.87 12.33 6.69 10.28 7.45 8.64C5.78 10 4.87 12.3 5 14.47C5.06 14.97 5.12 15.47 5.29 15.97C5.43 16.57 5.7 17.17 6 17.7C7.08 19.43 8.95 20.67 10.96 20.92C13.1 21.19 15.39 20.8 17.03 19.32C18.86 17.66 19.5 15 18.56 12.72L18.43 12.46C18.22 12 17.66 11.2 17.66 11.2M14.5 17.5C14.22 17.74 13.76 18 13.4 18.1C12.28 18.5 11.16 17.94 10.5 17.28C11.69 17 12.4 16.12 12.61 15.23C12.78 14.43 12.46 13.77 12.33 13C12.21 12.26 12.23 11.63 12.5 10.94C12.69 11.32 12.89 11.7 13.13 12C13.9 13 15.11 13.44 15.37 14.8C15.41 14.94 15.43 15.08 15.43 15.23C15.46 16.05 15.1 16.95 14.5 17.5H14.5Z\" fill=\"#fff\" transform=\"translate(256 292) scale(10) translate(-12 -12)\"/>";
function g({ size: e = 28 }) {
	return /* @__PURE__ */ (0, p.jsx)("svg", {
		className: "logo-mark",
		viewBox: "0 0 512 512",
		width: e,
		height: e,
		"aria-hidden": "true",
		dangerouslySetInnerHTML: { __html: h }
	});
}
// src/types.ts
var _ = [
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
	"sunday"
], v = {
	heat: "Heating",
	water: "Hot water"
}, y = 3, b = (e) => e && typeof e == "object" && e.error && typeof e.error == "object" ? e.error : e, x = (e) => b(e)?.code === y, S = (e) => {
	let t = b(e);
	if (typeof t == "string") return t;
	if (typeof t?.message == "string" && t.message) return t.message;
	if (t?.code !== void 0) return `Error: ${t.code}`;
	try {
		return JSON.stringify(t);
	} catch {
		return String(t);
	}
};
// src/api.ts
function C(e, t, n) {
	let [r, i] = (0, d.useState)(!1), [a, o] = (0, d.useState)(null);
	return {
		busy: r,
		result: a,
		send: async (r, a) => {
			i(!0);
			try {
				await e().callWS({
					entry_id: t,
					channel: n,
					...r
				}), o({
					kind: "ok",
					text: a
				});
			} catch (e) {
				o({
					kind: "error",
					text: S(e)
				});
			} finally {
				i(!1);
			}
		}
	};
}
var w = new Intl.DateTimeFormat(void 0, { weekday: "short" }), T = new Intl.DateTimeFormat(void 0, {
	weekday: "short",
	day: "numeric",
	month: "short"
}), E = new Intl.DateTimeFormat(void 0, {
	hour: "2-digit",
	minute: "2-digit"
});
function D(e) {
	let t = typeof e == "string" ? new Date(e) : e;
	return Number.isNaN(t.getTime()) ? "" : `${((t.getTime() - Date.now()) / 864e5 < 6 ? w : T).format(t)} ${E.format(t)}`;
}
var O = (e) => e.length === 0 ? "rooms" : e.length <= 2 ? e.join(" and ") : `${e.length} rooms`, k = (e) => e < 60 ? `${e} min` : e % 60 ? `${Math.floor(e / 60)} h ${e % 60} min` : `${e / 60} h`;
function ee(e) {
	return e ? `Away until ${D(e)}` : "Away";
}
function A(e, t = !0) {
	(0, d.useEffect)(() => {
		if (!t || !e) return;
		let n = (t) => t.key === "Escape" && e();
		return window.addEventListener("keydown", n), () => window.removeEventListener("keydown", n);
	}, [e, t]);
}
// src/BackToSchedule.tsx
function te({ text: e, busy: t, onClick: n }) {
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "holiday-row back-to-schedule",
		children: [
			/* @__PURE__ */ (0, p.jsx)(m, { name: "calendar-clock" }),
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "holiday-text",
				children: e
			}),
			/* @__PURE__ */ (0, p.jsx)("button", {
				className: "ghost write",
				disabled: t,
				onClick: n,
				children: "Back to schedule"
			})
		]
	});
}
// src/Holiday.tsx
var j = (e) => String(e).padStart(2, "0"), M = (e) => `${e.getFullYear()}-${j(e.getMonth() + 1)}-${j(e.getDate())}T${j(e.getHours())}:${j(e.getMinutes())}`;
function ne({ hasHeat: e, hasWater: t, frost: n, busy: r, onGo: i, onClose: a }) {
	let [o, s] = (0, d.useState)(() => {
		let e = /* @__PURE__ */ new Date();
		return e.setDate(e.getDate() + 7), e.setHours(14, 0, 0, 0), M(e);
	}), [c, l] = (0, d.useState)(!1);
	A(a);
	let u = new Date(o), f = !c || !Number.isNaN(u.getTime()) && u.getTime() > Date.now() + 6e4, m = [e && `the heating and rooms hold frost protection (${n.toFixed(1)}°)`, t && "hot water is off"].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " and $1");
	return /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => {
			e.stopPropagation(), a();
		},
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet heat",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": "Away",
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-title",
					children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: "Away" }), /* @__PURE__ */ (0, p.jsxs)("span", {
						className: "muted",
						children: [
							"While you're away, ",
							m,
							". Then everything goes back to what it was doing."
						]
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "How long"
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "sheet-lengths",
						children: [/* @__PURE__ */ (0, p.jsx)("button", {
							className: c ? "" : "on",
							onClick: () => l(!1),
							children: "Until I'm back"
						}), /* @__PURE__ */ (0, p.jsx)("button", {
							className: c ? "on" : "",
							onClick: () => l(!0),
							children: "Until a date"
						})]
					})]
				}),
				c && /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "Back on"
					}), /* @__PURE__ */ (0, p.jsx)("input", {
						className: "sheet-time",
						type: "datetime-local",
						value: o,
						min: M(/* @__PURE__ */ new Date()),
						onChange: (e) => s(e.target.value)
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "sheet-go",
					disabled: r || !f,
					onClick: () => i(c ? u : null),
					children: c ? f ? `Away until ${D(u)}` : "Pick a time in the future" : "Away until I'm back"
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "ghost sheet-cancel",
					onClick: a,
					children: "Cancel"
				})
			]
		})
	});
}
// src/roomText.ts
var re = (e) => e == null ? "–" : `${e.toFixed(1)}°`;
function ie(e) {
	let t = e.sensor_states ?? [];
	return t.length ? t.length === 1 ? t[0].name : `average of ${t.length} sensors` : "temperature from the valves";
}
function ae(e) {
	let t = e.sensor_states ?? [];
	if (t.length < 2) return null;
	let n = t.map((e) => `${e.name} ${e.temperature == null ? "not responding" : re(e.temperature)}`).join(", "), r = t.filter((e) => e.temperature != null).length;
	return r ? {
		text: `Average of ${r === t.length ? t.length : `${r} of ${t.length}`} sensors: ${n}`,
		warn: r < t.length
	} : null;
}
function oe(e) {
	if (!(e.sensors ?? []).length || !e.external_sensor) return null;
	let t = e.valve_states.length, n = (t) => e.valve_states.filter((e) => e.external_sensor === t).map((e) => e.name);
	if (e.external_sensor === "off") return {
		text: t === 1 ? "The valve uses its own sensor" : "The valves use their own sensors",
		warn: !1
	};
	if (e.external_sensor === "using") return {
		text: t === 1 ? "The valve uses the room sensor" : "The valves use the room sensor",
		warn: !1
	};
	if (e.external_sensor === "unsupported") return e.capabilities?.includes("room_sensor") ?? !0 ? {
		text: t === 1 ? "This valve can't use the room sensor" : "These valves can't use the room sensor",
		warn: !1
	} : {
		text: t === 1 ? "The valve heats to its own reading" : "The valves heat to their own readings",
		warn: !1
	};
	if (e.temperature_source !== "sensor") return {
		text: e.sensors.length > 1 ? "Room sensors not responding: the valves use their own" : "Room sensor not responding: the valves use their own",
		warn: !0
	};
	if (e.external_sensor === "partly") {
		let e = n("unsupported"), r = n("using").length;
		return {
			text: `${r} of ${t} valves ${r === 1 ? "uses" : "use"} the room sensor${e.length ? `; ${e.join(", ")} can't` : ""}`,
			warn: !1
		};
	}
	return {
		text: "Giving the valves the room temperature…",
		warn: !1
	};
}
function se(e) {
	return e.window ? e.window.source === "sensor" ? "Window open" : "Window open?" : null;
}
var ce = (e) => e ? new Date(e).toLocaleTimeString([], {
	hour: "2-digit",
	minute: "2-digit"
}) : null;
function le(e) {
	let t = e.window;
	if (!t) return null;
	let n = `${(e.frost ?? 12).toFixed(0)}°`;
	if (t.source === "sensor") return `${t.sensors.length ? t.sensors.join(", ") : "A window"} ${t.sensors.length > 1 ? "are" : "is"} open: the valves are at ${n} until it's closed`;
	if (t.source === "drop") {
		let e = ce(t.until);
		return `The room cooled quickly, so a window may be open: the valves are at ${n}${e ? ` until ${e}` : ""}, or until it warms up again`;
	}
	return `${t.valves.join(", ") || "A valve"} closed itself for an open window. The boiler won't fire for this room meanwhile`;
}
function ue(e) {
	return e.boost ? `Boost · ${k(e.boost.remaining)} left` : e.away ? "Away" : e.preheat?.active_for ? `Pre-heating for ${e.preheat.active_for}` : e.mode === "schedule" ? "On the valves' schedule" : e.mode === "off" ? "Off" : "Manual";
}
// src/Overview.tsx
var de = [
	30,
	60,
	120,
	180
];
function fe({ getHass: e, devices: t, status: n, limits: r, onOpenDevice: i, onOpenRoom: a }) {
	let [o, s] = (0, d.useState)([]), [c, l] = (0, d.useState)("all");
	(0, d.useEffect)(() => {
		let t = e().connection.subscribeMessage((e) => s(e.rooms), { type: "hive_local/rooms/subscribe" });
		return () => {
			t.then((e) => e()).catch(() => {});
		};
	}, [e]);
	let u = t.flatMap((e) => e.channels.map((t) => ({
		d: e,
		c: t,
		s: n[e.entry_id]?.[t]?.status ?? null
	}))), f = t.length > 1, h = [
		{
			id: "all",
			label: "All",
			icon: ""
		},
		{
			id: "heat",
			label: "Heating",
			icon: "radiator"
		},
		...u.some(({ c: e }) => e === "water") ? [{
			id: "water",
			label: "Hot water",
			icon: "water-boiler"
		}] : []
	];
	return /* @__PURE__ */ (0, p.jsx)("div", {
		className: "home",
		children: t.length > 0 && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
			/* @__PURE__ */ (0, p.jsx)("h3", {
				className: "home-section write",
				children: "Quick actions"
			}),
			/* @__PURE__ */ (0, p.jsx)(pe, {
				getHass: e,
				devices: t,
				status: n,
				rooms: o
			}),
			/* @__PURE__ */ (0, p.jsx)("h3", {
				className: "home-section",
				children: "Your devices"
			}),
			h.length > 2 && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "pills",
				role: "tablist",
				"aria-label": "Show",
				children: h.map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
					role: "tab",
					"aria-selected": c === e.id,
					className: `pill ${c === e.id ? "on" : ""}`,
					onClick: () => l(e.id),
					children: [
						e.icon && /* @__PURE__ */ (0, p.jsx)(m, { name: e.icon }),
						" ",
						e.label
					]
				}, e.id))
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "device-grid",
				children: [u.filter(({ c: e }) => c === "all" || c === e).map(({ d: t, c: a }) => /* @__PURE__ */ (0, p.jsx)(ge, {
					getHass: e,
					device: t,
					channel: a,
					info: n[t.entry_id]?.[a],
					showDevice: f,
					limits: r,
					onOpen: () => i(t.entry_id, a)
				}, `${t.entry_id}-${a}`)), (c === "all" || c === "heat") && o.map((i) => {
					let o = n[i.receiver ?? t[0]?.entry_id ?? ""]?.heat;
					return /* @__PURE__ */ (0, p.jsx)(he, {
						getHass: e,
						room: i,
						showReceiver: f,
						limits: r,
						defaultMinutes: o?.boost_minutes ?? 60,
						defaultTemp: o?.boost_temperature ?? 21,
						onOpen: () => a(i.id)
					}, i.id);
				})]
			})
		] })
	});
}
function pe({ getHass: e, devices: t, status: n, rooms: r }) {
	let [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(null), [c, l] = (0, d.useState)(!1), u = t.length > 1, f = async (t, n, r) => {
		a(t);
		try {
			let t = 0;
			for (let r of n) t += (await e().callWS(r))?.failed?.length ?? 0;
			return s(t ? {
				ok: !1,
				text: `${r}, but ${t} valve${t > 1 ? "s" : ""} didn't take it`
			} : {
				ok: !0,
				text: r
			}), !0;
		} catch (e) {
			return s({
				ok: !1,
				text: S(e)
			}), !1;
		} finally {
			a(null);
		}
	}, h = [], g = t.flatMap((e) => e.channels.map((t) => ({
		d: e,
		c: t,
		info: n[e.entry_id]?.[t]
	}))), _ = g.map(({ info: e }) => e?.holiday).find((e) => e), v = g.find(({ c: e }) => e === "heat")?.info;
	_ ? h.push({
		id: "holiday-end",
		label: _.until ? `I'm back · away until ${D(_.until)}` : "I'm back",
		icon: "home-import-outline",
		kind: "neutral",
		msgs: [{ type: "hive_local/holiday/cancel" }],
		done: "Welcome back: everything's back to what it was doing"
	}) : h.push({
		id: "holiday",
		label: "Away",
		icon: "bag-suitcase",
		kind: "neutral",
		msgs: [],
		done: "",
		open: () => l(!0)
	});
	for (let e of t) for (let t of e.channels) {
		let r = n[e.entry_id]?.[t];
		if (r?.status?.mode === "boost" && !r?.holiday?.holding) continue;
		let i = k(r?.boost_minutes ?? 30), a = t === "water" ? "hot water" : "heating";
		h.push({
			id: `boost-${e.entry_id}-${t}`,
			label: `Boost ${a} · ${i}${u ? ` (${e.name})` : ""}`,
			icon: "rocket-launch",
			kind: t,
			msgs: [{
				type: "hive_local/boost",
				entry_id: e.entry_id,
				channel: t
			}],
			done: `Boosting ${a} for ${i}`
		});
	}
	let y = t.flatMap((e) => e.channels.filter((t) => {
		let r = n[e.entry_id]?.[t], i = r?.status?.mode;
		return i && i !== "schedule" && !r?.holiday && !(r?.demand?.active && !r.demand.on_manual) && !r?.preheat?.active_for;
	}).map((t) => ({
		d: e,
		c: t
	}))), b = r.filter((e) => e.valves.length && !e.away && e.has_schedule && (e.boost || e.mode !== "schedule"));
	return (y.length || b.length) && h.push({
		id: "schedule",
		label: "Everything back to schedule",
		icon: "calendar-clock",
		kind: "neutral",
		msgs: [...y.map(({ d: e, c: t }) => ({
			type: "hive_local/back_to_schedule",
			entry_id: e.entry_id,
			channel: t
		})), ...b.map((e) => ({
			type: "hive_local/rooms/back_to_schedule",
			room_id: e.id
		}))],
		done: "Back on the schedule"
	}), /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		/* @__PURE__ */ (0, p.jsx)("div", {
			className: "quick write",
			children: h.map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
				className: `quick-action ${e.kind}`,
				disabled: i != null,
				onClick: () => e.open ? e.open() : f(e.id, e.msgs, e.done),
				children: [/* @__PURE__ */ (0, p.jsx)("span", {
					className: "quick-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: i === e.id ? "timer-sand" : e.icon })
				}), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "quick-label",
					children: e.label
				})]
			}, e.id))
		}),
		o && /* @__PURE__ */ (0, p.jsx)("div", {
			className: `status ${o.ok ? "ok" : "error"}`,
			children: o.text
		}),
		c && /* @__PURE__ */ (0, p.jsx)(ne, {
			hasHeat: g.some(({ c: e }) => e === "heat"),
			hasWater: g.some(({ c: e }) => e === "water"),
			frost: v?.frost_temperature ?? 12,
			busy: i != null,
			onGo: (e) => f("holiday", [{
				type: "hive_local/holiday/set",
				...e ? { until: e.toISOString() } : {}
			}], e ? `Away until ${D(e)}` : "Away until you're back").then((e) => e && l(!1)),
			onClose: () => l(!1)
		})
	] });
}
var me = [
	30,
	60,
	120,
	180
];
function he({ getHass: e, room: t, showReceiver: n, limits: r, defaultMinutes: i, defaultTemp: a, onOpen: o, page: s }) {
	let [c, l] = (0, d.useState)(!1), [u, f] = (0, d.useState)(!1), [h, g] = (0, d.useState)(""), _ = async (n) => {
		f(!0);
		try {
			await e().callWS({
				room_id: t.id,
				...n
			}), g(""), l(!1);
		} catch (e) {
			g(S(e));
		} finally {
			f(!1);
		}
	}, v = t.boost ?? null, y = se(t), b = v ? `${v.temperature}°` : t.window_target == null ? t.target == null ? t.target_range ? `${t.target_range[0]}–${t.target_range[1]}°` : null : `${t.target}°` : `${t.window_target}°`, x = v ? `Boost · ${k(v.remaining)} left` : t.preheat?.active_for ? `Pre-heating for ${t.preheat.active_for}` : `${t.valves.length} valve${t.valves.length === 1 ? "" : "s"}`, C = (e) => Math.min(r?.heat_max ?? 32, Math.max(5, Math.round(e * 2) / 2)), w = Math.min(360, Math.max(15, i)), T = [.../* @__PURE__ */ new Set([...me, w])].sort((e, t) => e - t);
	return /* @__PURE__ */ (0, p.jsxs)("section", {
		className: `card device room-device ${t.heating ? "heating" : "idle"}`,
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "device-head",
				...s ? {} : {
					role: "button",
					tabIndex: 0,
					onClick: o,
					onKeyDown: (e) => e.key === "Enter" && o?.()
				},
				children: [/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-row",
					children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "device-icon room",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "home-thermometer-outline" })
						}),
						/* @__PURE__ */ (0, p.jsxs)("div", {
							className: "device-name",
							children: [/* @__PURE__ */ (0, p.jsx)("span", { children: t.name }), /* @__PURE__ */ (0, p.jsxs)("span", {
								className: "muted small",
								children: [n && t.receiver_name ? `${t.receiver_name} · ${x}` : x, y ? /* @__PURE__ */ (0, p.jsxs)("span", {
									className: "warn",
									children: [" · ", y]
								}) : t.battery_low ? /* @__PURE__ */ (0, p.jsxs)("span", {
									className: "warn",
									children: [
										" · battery ",
										t.lowest_battery,
										"%"
									]
								}) : t.unavailable.length ? /* @__PURE__ */ (0, p.jsxs)("span", {
									className: "warn",
									children: [
										" · ",
										t.unavailable.length,
										" not responding"
									]
								}) : null]
							})]
						}),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "device-status",
							children: t.away && !v ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
								"Away ",
								/* @__PURE__ */ (0, p.jsxs)("b", { children: [t.frost ?? 12, "°"] }),
								" ",
								/* @__PURE__ */ (0, p.jsx)(m, {
									name: "bag-suitcase",
									className: "status-icon away"
								})
							] }) : t.heating ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
								"Heating to ",
								/* @__PURE__ */ (0, p.jsx)("b", { children: b }),
								" ",
								/* @__PURE__ */ (0, p.jsx)(m, {
									name: "fire",
									className: "status-icon heat"
								})
							] }) : b ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
								"Target ",
								/* @__PURE__ */ (0, p.jsx)("b", { children: b }),
								t.mode !== "off" && !t.window && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [" ", /* @__PURE__ */ (0, p.jsx)(m, {
									name: "check-circle-outline",
									className: "status-icon done"
								})] })
							] }) : "No target"
						})
					]
				}), /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-row",
					children: [/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "device-big",
						children: [
							t.current_temperature == null ? "–" : t.current_temperature.toFixed(1),
							/* @__PURE__ */ (0, p.jsx)("span", { children: "°" }),
							/* @__PURE__ */ (0, p.jsx)("small", { children: t.temperature_source === "sensor" ? "Actual" : "Valves" })
						]
					}), /* @__PURE__ */ (0, p.jsxs)("button", {
						className: `device-action write ${v ? "boosting" : ""}`,
						disabled: u,
						onClick: (e) => {
							e.stopPropagation(), l(!0);
						},
						children: [
							/* @__PURE__ */ (0, p.jsx)(m, { name: "rocket-launch" }),
							" ",
							v ? "Boosting" : "Boost"
						]
					})]
				})]
			}),
			h && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: h
			}),
			c && /* @__PURE__ */ (0, p.jsx)(_e, {
				title: v ? "Boosting" : "Boost",
				subtitle: t.name,
				water: !1,
				boosting: !!v,
				preheatFor: null,
				remaining: v?.remaining ?? null,
				boostTarget: v?.temperature ?? null,
				defaultMinutes: w,
				defaultTemp: C(a),
				durations: T,
				clampTemp: C,
				busy: u,
				onBoost: (e, t) => _({
					type: "hive_local/rooms/boost",
					minutes: e,
					temperature: t
				}),
				onStop: () => _({ type: "hive_local/rooms/cancel_boost" }),
				onClose: () => l(!1)
			})
		]
	});
}
function ge({ getHass: e, device: t, channel: n, info: r, showDevice: i, limits: a, onOpen: o, page: s = !1 }) {
	let c = n === "water", l = r?.status ?? null, { busy: u, result: f, send: h } = C(e, t.entry_id, n), g = !!l && l.mode !== "off" && l.heating, _ = !l || l.mode === "off" ? "off" : g ? "heating" : "idle", y = !c && l?.setpoint != null && l.setpoint <= 1, b = r?.demand?.on_manual ? r.demand.manual_setpoint : null, x = c || l?.setpoint == null ? null : b ?? (y ? r?.frost_temperature ?? null : l.setpoint), S = [
		{
			id: "schedule",
			label: "Schedule"
		},
		{
			id: "manual",
			label: c ? "Always on" : "Manual"
		},
		{
			id: "off",
			label: "Off"
		}
	], w = r?.boost_minutes ?? 30, T = r?.boost_temperature ?? 21, [E, A] = (0, d.useState)(!1), j = a?.boost_min_temp ?? 5, M = a?.heat_max ?? 32, ne = (e) => Math.min(M, Math.max(j, Math.round(e * 2) / 2)), re = [.../* @__PURE__ */ new Set([...de, w])].filter((e) => e <= (a?.boost_max_minutes ?? 360)).sort((e, t) => e - t), [ie, ae] = (0, d.useState)(null), oe = (0, d.useRef)(void 0);
	(0, d.useEffect)(() => () => window.clearTimeout(oe.current), []), (0, d.useEffect)(() => ae(null), [l?.setpoint, l?.mode]);
	let se = !c && !!l && l.mode !== "off", ce = (e) => {
		let t = ne((ie ?? x ?? 20) + e);
		ae(t), window.clearTimeout(oe.current), oe.current = window.setTimeout(() => {
			h({
				type: "hive_local/target",
				temperature: t
			}, `Set to ${t}°`).then(() => window.setTimeout(() => ae(null), 8e3));
		}, 1200);
	}, le = ie ?? x, ue = (e, t) => h({
		type: "hive_local/boost",
		minutes: e,
		...c ? {} : { temperature: t }
	}, `Boosting for ${k(e)}`).then(() => A(!1)), fe = !!r?.holiday?.holding, pe = l ? fe ? "Away at" : b == null ? l.mode === "boost" ? "Boost to" : y && ie == null ? "Frost" : l.mode === "manual" ? "Hold at" : "Target" : "Hold at" : "", me = l?.mode === "boost" && !fe, he = me ? r?.preheat?.active_for ?? null : null, ge = he != null, N = me && !ge && r?.demand?.active ? O(r.demand.rooms) : null, P = N != null && !!r?.demand?.on_manual, ve = "Waiting for the receiver…";
	l && (ve = l.mode === "off" ? "Off" : me ? c ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: ["Boosting ", /* @__PURE__ */ (0, p.jsx)(m, {
		name: "rocket-launch",
		className: "status-icon"
	})] }) : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		"Boosting to ",
		/* @__PURE__ */ (0, p.jsxs)("b", { children: [l.setpoint, "°"] }),
		" ",
		/* @__PURE__ */ (0, p.jsx)(m, {
			name: "rocket-launch",
			className: "status-icon"
		})
	] }) : c ? g ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: ["Heating water ", /* @__PURE__ */ (0, p.jsx)(m, {
		name: "water",
		className: "status-icon"
	})] }) : "Not heating now" : g ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		"Heating to ",
		/* @__PURE__ */ (0, p.jsxs)("b", { children: [x, "°"] }),
		" ",
		/* @__PURE__ */ (0, p.jsx)(m, {
			name: "fire",
			className: "status-icon"
		})
	] }) : y ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: ["Frost protection ", /* @__PURE__ */ (0, p.jsxs)("b", { children: [x, "°"] })] }) : x == null ? "Idle" : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		"Target ",
		/* @__PURE__ */ (0, p.jsxs)("b", { children: [x, "°"] }),
		" ",
		/* @__PURE__ */ (0, p.jsx)(m, {
			name: "check-circle-outline",
			className: "status-icon done"
		})
	] })), l && ge && (ve = /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		"Pre-heating to ",
		/* @__PURE__ */ (0, p.jsxs)("b", { children: [l.setpoint, "°"] }),
		" ",
		/* @__PURE__ */ (0, p.jsx)(m, {
			name: "sun-clock",
			className: "status-icon"
		})
	] })), l && N && (ve = /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: ["Heating for rooms ", /* @__PURE__ */ (0, p.jsx)(m, {
		name: "home-thermometer-outline",
		className: "status-icon"
	})] }));
	let ye = r?.holiday ?? null, be = ye ? ee(ye.until) : null;
	l && ye && !me && !g && (ve = c ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: ["Off while away ", /* @__PURE__ */ (0, p.jsx)(m, {
		name: "bag-suitcase",
		className: "status-icon away"
	})] }) : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		"Away ",
		/* @__PURE__ */ (0, p.jsxs)("b", { children: [l.setpoint, "°"] }),
		" ",
		/* @__PURE__ */ (0, p.jsx)(m, {
			name: "bag-suitcase",
			className: "status-icon away"
		})
	] }));
	let xe = l ? be && !me ? be : ge ? `Pre-heating for ${r?.preheat?.active_for}` : N ? `Heating for ${N}` : l.mode === "boost" ? l.boost_remaining == null ? "Boost" : `Boost · ${k(l.boost_remaining)} left` : l.mode === "schedule" ? "On schedule" : S.find((e) => e.id === l.mode)?.label : "", Se = s;
	return /* @__PURE__ */ (0, p.jsxs)("section", {
		className: `card device ${n} ${_} ${s ? "page" : ""}`,
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "device-head",
				...s ? {} : {
					role: "button",
					tabIndex: 0,
					onClick: o,
					onKeyDown: (e) => e.key === "Enter" && e.target === e.currentTarget && o?.()
				},
				children: [/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-row",
					children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: `device-icon ${n}`,
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: c ? "water-boiler" : "radiator" })
						}),
						/* @__PURE__ */ (0, p.jsxs)("div", {
							className: "device-name",
							children: [/* @__PURE__ */ (0, p.jsx)("span", { children: v[n] }), /* @__PURE__ */ (0, p.jsx)("span", {
								className: "muted small",
								children: i ? `${t.name} · ${xe}` : xe
							})]
						}),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "device-status",
							children: ve
						})
					]
				}), /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-row",
					children: [/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "device-big",
						children: [
							c ? l ? l.mode === "off" ? "Off" : g ? "On" : "Idle" : "–" : l?.current_temperature == null ? "–" : l.current_temperature.toFixed(1),
							!c && /* @__PURE__ */ (0, p.jsx)("span", { children: "°" }),
							/* @__PURE__ */ (0, p.jsx)("small", { children: c ? "Now" : "Actual" })
						]
					}), /* @__PURE__ */ (0, p.jsxs)("button", {
						className: `device-action write ${me ? "boosting" : ""}`,
						disabled: u || !l,
						onClick: (e) => {
							e.stopPropagation(), A(!0);
						},
						children: [
							/* @__PURE__ */ (0, p.jsx)(m, { name: ge ? "sun-clock" : N ? "home-thermometer-outline" : "rocket-launch" }),
							" ",
							ge ? "Pre-heating" : N ? "For rooms" : me ? "Boosting" : "Boost"
						]
					})]
				})]
			}),
			Se && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "device-body",
				children: [
					!c && /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "target-row",
						children: [/* @__PURE__ */ (0, p.jsxs)("div", {
							className: "target-text",
							children: [/* @__PURE__ */ (0, p.jsx)("span", {
								className: "target-label",
								children: pe || "Target"
							}), /* @__PURE__ */ (0, p.jsx)("span", {
								className: "muted small",
								children: l ? fe && ye ? ye.until ? `While you're away, until ${D(ye.until)}` : "While you're away" : l.mode === "off" ? "Turn the heating on to set a target" : l.mode === "schedule" ? "Until the next scheduled change" : b == null && l.mode === "boost" ? "Keeps the boost time left" : "Held until you change it" : ""
							})]
						}), /* @__PURE__ */ (0, p.jsxs)("div", {
							className: "target-control",
							children: [
								/* @__PURE__ */ (0, p.jsx)("button", {
									className: "round target-btn write",
									disabled: !se,
									onClick: () => ce(-.5),
									"aria-label": "Lower the target",
									children: /* @__PURE__ */ (0, p.jsx)(m, { name: "minus" })
								}),
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: `target-value ${ie == null ? "" : "pending"}`,
									children: le != null && l?.mode !== "off" ? `${le.toFixed(1)}°` : "–"
								}),
								/* @__PURE__ */ (0, p.jsx)("button", {
									className: "round target-btn write",
									disabled: !se,
									onClick: () => ce(.5),
									"aria-label": "Raise the target",
									children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
								})
							]
						})]
					}),
					ye && /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "holiday-row",
						children: [
							/* @__PURE__ */ (0, p.jsx)(m, { name: "bag-suitcase" }),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "holiday-text",
								children: [
									ye.until ? be : "Away until you're back",
									", then back to ",
									ye.restore_mode === "schedule" ? "the schedule" : S.find((e) => e.id === ye.restore_mode)?.label.toLowerCase()
								]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								className: "ghost write",
								disabled: u,
								onClick: () => h({ type: "hive_local/holiday/cancel" }, "Holiday ended"),
								children: "End"
							})
						]
					}),
					l && !ye && !ge && (!N || P) && l.mode !== "schedule" && /* @__PURE__ */ (0, p.jsx)(te, {
						text: me && !N ? "Boosting instead of your schedule" : "Your schedule isn't being used",
						busy: u,
						onClick: () => h({ type: "hive_local/back_to_schedule" }, "Following the schedule")
					}),
					/* @__PURE__ */ (0, p.jsx)("div", {
						className: "segmented full write",
						children: S.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
							className: l?.mode === e.id || (ge || N && !P) && e.id === "schedule" || P && e.id === "manual" ? "on" : "",
							disabled: u || !l,
							onClick: () => h({
								type: "hive_local/mode",
								mode: e.id
							}, e.id === "schedule" ? "Following the schedule" : e.label),
							children: e.label
						}, e.id))
					})
				]
			}),
			f?.kind === "error" && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: f.text
			}),
			E && /* @__PURE__ */ (0, p.jsx)(_e, {
				title: ge ? "Pre-heating" : N ? "Heating for rooms" : me ? "Boosting" : "Boost",
				subtitle: i ? `${t.name} · ${v[n]}` : v[n],
				water: c,
				boosting: me,
				preheatFor: he,
				demandFor: N,
				demandManual: P,
				remaining: l?.boost_remaining ?? null,
				boostTarget: me ? l?.setpoint ?? null : null,
				defaultMinutes: w,
				defaultTemp: T,
				durations: re,
				clampTemp: ne,
				busy: u,
				onBoost: ue,
				onStop: () => h({ type: "hive_local/cancel_boost" }, N ? P ? "Back to Manual" : "Back to the schedule" : "Boost cancelled").then(() => A(!1)),
				onClose: () => A(!1)
			})
		]
	});
}
function _e({ title: e, subtitle: t, water: n, boosting: r, preheatFor: i, demandFor: a, demandManual: o, remaining: s, boostTarget: c, defaultMinutes: l, defaultTemp: u, durations: f, clampTemp: h, busy: g, onBoost: _, onStop: v, onClose: y }) {
	let [b, x] = (0, d.useState)(l), [S, C] = (0, d.useState)(u);
	return A(y), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => {
			e.stopPropagation(), y();
		},
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: `sheet ${n ? "water" : "heat"}`,
			role: "dialog",
			"aria-modal": "true",
			"aria-label": `${e} ${t}`,
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-title",
					children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: e }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted",
						children: t
					})]
				}),
				r ? /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-live",
					children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "clock-outline" }), /* @__PURE__ */ (0, p.jsx)("span", { children: i ? `Warming up${c == null ? "" : ` to ${c}°`} for ${i}, when your schedule changes` : a ? `Heating for ${a} until warm, then back to ${o ? "Manual" : "your schedule"}` : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [s == null ? "Boosting" : `${k(s)} left`, !n && c != null ? ` · to ${c}°` : ""] }) })]
				}) : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [!n && /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "Temperature"
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "sheet-temp",
						children: [
							/* @__PURE__ */ (0, p.jsx)("button", {
								className: "round sheet-step",
								onClick: () => C(h(S - .5)),
								"aria-label": "Lower",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "minus" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "sheet-temp-value",
								children: [S.toFixed(1), "°"]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								className: "round sheet-step",
								onClick: () => C(h(S + .5)),
								"aria-label": "Raise",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
							})
						]
					})]
				}), /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "How long"
					}), /* @__PURE__ */ (0, p.jsx)("div", {
						className: "sheet-lengths",
						role: "radiogroup",
						"aria-label": "How long",
						children: f.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
							role: "radio",
							"aria-checked": e === b,
							className: e === b ? "on" : "",
							onClick: () => x(e),
							children: k(e)
						}, e))
					})]
				})] }),
				r ? /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "sheet-go stop",
					disabled: g,
					onClick: v,
					children: [
						/* @__PURE__ */ (0, p.jsx)("span", { className: "stop-square" }),
						" ",
						i ? "Stop pre-heating" : a ? "Stop for now" : "Stop boost"
					]
				}) : /* @__PURE__ */ (0, p.jsx)("button", {
					className: "sheet-go",
					disabled: g,
					onClick: () => _(b, S),
					children: n ? `Boost hot water for ${k(b)}` : `Boost to ${S.toFixed(1)}° for ${k(b)}`
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "ghost sheet-cancel",
					onClick: y,
					children: "Cancel"
				})
			]
		})
	});
}
// src/PageHeader.tsx
var N = [
	{
		id: "control",
		label: "Control"
	},
	{
		id: "schedule",
		label: "Schedule"
	},
	{
		id: "history",
		label: "History"
	}
];
function P({ title: e, subtitle: t, tab: n, onTab: r, onBack: i }) {
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("div", {
		className: "page-head",
		children: [/* @__PURE__ */ (0, p.jsx)("button", {
			className: "round ghost",
			onClick: i,
			"aria-label": "Back to the overview",
			children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-left" })
		}), /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "page-title",
			children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: e }), /* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted small",
				children: t
			})]
		})]
	}), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "page-tabs",
		role: "tablist",
		children: N.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
			role: "tab",
			"aria-selected": e.id === n,
			className: e.id === n ? "on" : "",
			onClick: () => r(e.id),
			children: e.label
		}, e.id))
	})] });
}
// src/ReadOnly.ts
var ve = (0, d.createContext)(!1), ye = [
	60,
	90,
	120,
	180
], be = [
	15,
	30,
	45,
	60
];
function xe(e) {
	return e < 60 ? `${e} min` : `${e / 60} h`.replace(".5 h", "½ h");
}
function Se({ getHass: e, device: t, info: n }) {
	let { busy: r, result: i, send: a } = C(e, t.entry_id, "heat");
	return /* @__PURE__ */ (0, p.jsx)(Ce, {
		info: n,
		busy: r,
		result: i,
		send: (e, t) => a({
			type: "hive_local/preheat",
			...e
		}, t)
	});
}
function F({ getHass: e, room: t }) {
	let [n, r] = (0, d.useState)(!1), [i, a] = (0, d.useState)(null);
	return t.preheat ? /* @__PURE__ */ (0, p.jsx)(Ce, {
		info: t.preheat,
		busy: n,
		result: i,
		send: async (n, i) => {
			r(!0);
			try {
				await e().callWS({
					type: "hive_local/rooms/preheat",
					room_id: t.id,
					...n
				}), a({
					kind: "ok",
					text: i
				});
			} catch (e) {
				a({
					kind: "error",
					text: S(e)
				});
			} finally {
				r(!1);
			}
		},
		room: t
	}) : null;
}
function Ce({ info: e, busy: t, result: n, send: r, room: i }) {
	let a = i ? "this room" : "your home", o = (0, d.useContext)(ve), s = [.../* @__PURE__ */ new Set([...ye, e.max_lead])].sort((e, t) => e - t), c, l = i && i.mode !== "schedule";
	return c = e.enabled ? e.active_for ? `Pre-heating now${e.setpoint == null ? "" : ` to ${e.setpoint}°`}, for ${e.active_for}.` : l ? "Only while the room is on Schedule (its valves' own schedule)." : e.rate == null && e.rate_known === !1 ? `Working out how fast ${a} warms up…` : e.rate == null ? `Still learning how fast ${a} warms up (${e.warmups} of ${e.warmups_needed} warm-ups seen).` : e.schedule_known ? e.next?.skipped ? `Not pre-heating for ${e.next.at}: it was stopped early.${o ? "" : " Turn pre-heat off and on to start it again."}` : e.next ? `Next: starts ${e.next.start} to reach ${e.next.setpoint}° by ${e.next.at}` + (e.slope != null && e.outdoor != null ? `, it's ${Math.round(e.outdoor)}° outside.` : ".") : "Nothing to pre-heat for yet." : i ? `Reading the valves' schedule${o ? "" : " (open the Schedule tab, or press a valve's dial to wake it)"}…` : "Reading the heating schedule…" : i ? "Warm the room up early, so it's there by the time its valves' schedule says." : "Start heating early, so it's warm by the time the schedule says.", /* @__PURE__ */ (0, p.jsxs)("section", {
		className: "card preheat",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "target-row",
				children: [/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-row",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "sun-clock" })
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "target-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", {
							className: "target-label",
							children: "Pre-heat"
						}), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: c
						})]
					})]
				}), /* @__PURE__ */ (0, p.jsx)("div", {
					className: "segmented write",
					role: "radiogroup",
					"aria-label": "Pre-heat",
					children: [!0, !1].map((n) => /* @__PURE__ */ (0, p.jsx)("button", {
						role: "radio",
						"aria-checked": e.enabled === n,
						className: e.enabled === n ? "on" : "",
						disabled: t,
						onClick: () => r({ enabled: n }, n ? "Pre-heat on" : "Pre-heat off"),
						children: n ? "On" : "Off"
					}, String(n)))
				})]
			}),
			e.enabled && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "target-row",
				children: [/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "target-text",
					children: [/* @__PURE__ */ (0, p.jsxs)("span", { children: ["Start at most", /* @__PURE__ */ (0, p.jsxs)("span", {
						className: "view-only",
						children: [" ", xe(e.max_lead)]
					})] }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: we(e, i ? "This room" : "Your home")
					})]
				}), /* @__PURE__ */ (0, p.jsx)("div", {
					className: "segmented write",
					role: "radiogroup",
					"aria-label": "Start at most",
					children: s.map((n) => /* @__PURE__ */ (0, p.jsx)("button", {
						role: "radio",
						"aria-checked": e.max_lead === n,
						className: e.max_lead === n ? "on" : "",
						disabled: t,
						onClick: () => r({ max_lead: n }, "Saved"),
						children: xe(n)
					}, n))
				})]
			}),
			!i && e.early_stop && /* @__PURE__ */ (0, p.jsx)(Te, {
				info: e.early_stop,
				busy: t,
				send: r
			}),
			i && e.active_for && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "room-sheet-actions write",
				children: /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "ghost",
					disabled: t,
					onClick: () => r({ stop: !0 }, "Stopped"),
					children: [/* @__PURE__ */ (0, p.jsx)("span", { className: "stop-square" }), " Stop pre-heating"]
				})
			}),
			n?.kind === "error" && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: n.text
			})
		]
	});
}
function we(e, t) {
	return e.rate == null ? "Before the scheduled time" : e.slope != null && e.rate_now != null && e.outdoor != null ? `${t} warms about ${e.rate_now.toFixed(1)}° an hour at ${Math.round(e.outdoor)}° outside` : `${t} warms about ${e.rate.toFixed(1)}° an hour`;
}
function Te({ info: e, busy: t, send: n }) {
	let r = [.../* @__PURE__ */ new Set([...be, e.max_lead])].sort((e, t) => e - t), i;
	return i = e.enabled ? e.stopping_for ? `Stopped early: the schedule takes over at ${e.stopping_for}.` : e.cooling == null ? `Still learning how fast your home cools (${e.cooldowns} of ${e.cooldowns_needed} cool-downs seen).` : e.next?.skipped ? `Not stopping early for ${e.next.at}: it was changed by hand.` : e.next ? `Stopping early at ${e.next.start}, for ${e.next.at}.` : "Nothing to stop early for yet." : "Turn the heating down before the schedule drops, when your home will stay warm until then.", /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("div", {
		className: "target-row early-stop",
		children: [/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "device-row",
			children: [/* @__PURE__ */ (0, p.jsx)("span", {
				className: "device-icon",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: "weather-night" })
			}), /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "target-text",
				children: [/* @__PURE__ */ (0, p.jsx)("span", {
					className: "target-label",
					children: "Stop early"
				}), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: i
				})]
			})]
		}), /* @__PURE__ */ (0, p.jsx)("div", {
			className: "segmented write",
			role: "radiogroup",
			"aria-label": "Stop early",
			children: [!0, !1].map((r) => /* @__PURE__ */ (0, p.jsx)("button", {
				role: "radio",
				"aria-checked": e.enabled === r,
				className: e.enabled === r ? "on" : "",
				disabled: t,
				onClick: () => n({ early_stop: r }, r ? "Early stop on" : "Early stop off"),
				children: r ? "On" : "Off"
			}, String(r)))
		})]
	}), e.enabled && /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "target-row",
		children: [/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "target-text",
			children: [/* @__PURE__ */ (0, p.jsxs)("span", { children: ["Stop at most", /* @__PURE__ */ (0, p.jsxs)("span", {
				className: "view-only",
				children: [" ", xe(e.max_lead)]
			})] }), /* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted small",
				children: e.cooling == null ? "Before the scheduled drop" : `Your home cools about ${e.cooling.toFixed(1)}° an hour with the boiler off`
			})]
		}), /* @__PURE__ */ (0, p.jsx)("div", {
			className: "segmented write",
			role: "radiogroup",
			"aria-label": "Stop at most",
			children: r.map((r) => /* @__PURE__ */ (0, p.jsx)("button", {
				role: "radio",
				"aria-checked": e.max_lead === r,
				className: e.max_lead === r ? "on" : "",
				disabled: t,
				onClick: () => n({ early_stop_max_lead: r }, "Saved"),
				children: xe(r)
			}, r))
		})]
	})] });
}
// src/ScheduleLibrary.tsx
var Ee = (e) => e[0].toUpperCase() + e.slice(1, 3), De = new Intl.DateTimeFormat(void 0, {
	hour: "2-digit",
	minute: "2-digit"
}), Oe = new Intl.DateTimeFormat(void 0, {
	weekday: "short",
	day: "numeric",
	month: "short"
});
function ke(e) {
	let t = /* @__PURE__ */ new Date(e * 1e3), n = Math.round((Ae(/* @__PURE__ */ new Date()) - Ae(t)) / 864e5);
	return `${n === 0 ? "Today" : n === 1 ? "Yesterday" : Oe.format(t)}, ${De.format(t)}`;
}
var Ae = (e) => new Date(e.getFullYear(), e.getMonth(), e.getDate()).getTime();
function je(e, t) {
	return _.filter((n) => t[n]?.length && JSON.stringify(t[n]) !== JSON.stringify(e[n]));
}
function Me(e) {
	return e.length ? e.length === 7 ? "Different every day" : `Different on ${e.map(Ee).join(", ")}` : "Same as now";
}
function Ne(e, t) {
	let [n, r] = (0, d.useState)(null), [i, a] = (0, d.useState)(null);
	return (0, d.useEffect)(() => {
		e().callWS({
			type: "hive_local/schedules",
			...t
		}).then(r, (e) => a(S(e)));
	}, [e, JSON.stringify(t)]), {
		library: n,
		setLibrary: r,
		error: i,
		setError: a
	};
}
function Pe({ title: e, intro: t, onClose: n, children: r }) {
	return A(n), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => {
			e.stopPropagation(), n();
		},
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet heat lib-sheet",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": e,
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-title",
					children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: e }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: t
					})]
				}),
				r,
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "ghost sheet-cancel",
					onClick: n,
					children: "Close"
				})
			]
		})
	});
}
function Fe({ getHass: e, which: t, noun: n, current: r, onRestore: i, onClose: a }) {
	let { library: o, error: s } = Ne(e, t), c = o?.versions ?? [];
	return /* @__PURE__ */ (0, p.jsxs)(Pe, {
		title: "Earlier versions",
		intro: `Every read and save is kept here, the last 20. Restoring one shows it as unsaved changes, so you can check it before saving it to the ${n}.`,
		onClose: a,
		children: [
			s && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: s
			}),
			o && !c.length && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted lib-empty",
				children: "Nothing yet: each read and save adds one."
			}),
			c.length > 0 && /* @__PURE__ */ (0, p.jsx)("ul", {
				className: "lib-list",
				children: c.map((e, t) => {
					let n = je(r, e.schedule), a = ke(e.at), o = _.filter((t) => !e.schedule[t]?.length).length;
					return /* @__PURE__ */ (0, p.jsxs)("li", {
						className: "lib-row",
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "lib-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: e.source === "write" ? "upload" : "download" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "lib-text",
								children: [/* @__PURE__ */ (0, p.jsxs)("span", {
									className: "lib-name",
									children: [a, t === 0 && /* @__PURE__ */ (0, p.jsx)("span", {
										className: "lib-chip",
										children: "Latest"
									})]
								}), /* @__PURE__ */ (0, p.jsxs)("span", {
									className: "muted small",
									children: [
										e.source === "write" ? "Saved" : "Read",
										o ? ` · ${7 - o} of 7 days` : "",
										" · ",
										Me(n)
									]
								})]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								onClick: () => i(e, a),
								disabled: !n.length,
								children: "Restore"
							})
						]
					}, e.id);
				})
			})
		]
	});
}
function Ie({ getHass: e, which: t, current: n, onApply: r, onClose: i }) {
	let { library: a, setLibrary: o, error: s, setError: c } = Ne(e, t), [l, u] = (0, d.useState)(""), [f, h] = (0, d.useState)(!1), [g, v] = (0, d.useState)(null), [y, b] = (0, d.useState)(null), x = a?.profiles ?? [], C = a?.presets ?? [], w = !_.some((e) => n[e]?.length), T = async (n) => {
		h(!0), c(null);
		try {
			let r = await e().callWS({
				...n,
				...t
			});
			return o(r), r;
		} catch (e) {
			return c(S(e)), null;
		} finally {
			h(!1);
		}
	}, E = async () => {
		let e = await T({
			type: "hive_local/schedules/profile/save",
			name: l,
			schedule: n
		});
		e && (v(`${e.replaced ? "Replaced" : "Saved"} ${l.trim()}.`), u(""));
	};
	return /* @__PURE__ */ (0, p.jsxs)(Pe, {
		title: "Profiles",
		intro: "Weeks you switch between, like Winter or Working from home, plus a recommended week to start from. Applying one shows it as unsaved changes; saving writes only the days that differ.",
		onClose: i,
		children: [
			/* @__PURE__ */ (0, p.jsxs)("form", {
				className: "lib-save",
				onSubmit: (e) => {
					e.preventDefault(), E();
				},
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "Save the schedule shown now as"
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "lib-save-row",
						children: [/* @__PURE__ */ (0, p.jsx)("input", {
							type: "text",
							value: l,
							maxLength: 40,
							placeholder: "A name, like Winter",
							onChange: (e) => {
								u(e.target.value), v(null);
							},
							"aria-label": "Profile name"
						}), /* @__PURE__ */ (0, p.jsx)("button", {
							type: "submit",
							className: "primary",
							disabled: f || w || !l.trim(),
							children: "Save"
						})]
					}),
					x.some((e) => e.name.toLowerCase() === l.trim().toLowerCase()) && /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: "This replaces the profile of the same name."
					})
				]
			}),
			s && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: s
			}),
			g && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status ok",
				children: g
			}),
			a && !x.length && !C.length && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted lib-empty",
				children: "No profiles yet."
			}),
			(C.length > 0 || x.length > 0) && /* @__PURE__ */ (0, p.jsxs)("ul", {
				className: "lib-list",
				children: [C.map((e) => {
					let t = je(n, e.schedule);
					return /* @__PURE__ */ (0, p.jsxs)("li", {
						className: "lib-row",
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "lib-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "bookmark-outline" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "lib-text",
								children: [/* @__PURE__ */ (0, p.jsxs)("span", {
									className: "lib-name",
									children: [e.name, /* @__PURE__ */ (0, p.jsx)("span", {
										className: "lib-chip",
										children: "Recommended"
									})]
								}), /* @__PURE__ */ (0, p.jsxs)("span", {
									className: "muted small",
									children: [
										e.description,
										" · ",
										Me(t)
									]
								})]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								onClick: () => r(e),
								disabled: !t.length,
								children: "Apply"
							})
						]
					}, `preset:${e.name}`);
				}), x.map((e) => {
					let t = je(n, e.schedule);
					return /* @__PURE__ */ (0, p.jsxs)("li", {
						className: "lib-row",
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "lib-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "bookmark-outline" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "lib-text",
								children: [/* @__PURE__ */ (0, p.jsx)("span", {
									className: "lib-name",
									children: e.name
								}), /* @__PURE__ */ (0, p.jsx)("span", {
									className: "muted small",
									children: Me(t)
								})]
							}),
							y === e.name ? /* @__PURE__ */ (0, p.jsx)("button", {
								className: "danger",
								onClick: () => {
									b(null), T({
										type: "hive_local/schedules/profile/delete",
										name: e.name
									});
								},
								disabled: f,
								children: "Delete"
							}) : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsx)("button", {
								className: "round ghost",
								"aria-label": `Delete ${e.name}`,
								onClick: () => b(e.name),
								disabled: f,
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "delete-outline" })
							}), /* @__PURE__ */ (0, p.jsx)("button", {
								onClick: () => r(e),
								disabled: !t.length,
								children: "Apply"
							})] })
						]
					}, e.name);
				})]
			})
		]
	});
}
// src/ScheduleEditor.tsx
var Le = [
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday"
], Re = ["saturday", "sunday"], ze = (e) => e[0].toUpperCase() + e.slice(1, 3), Be = (e) => {
	let [t, n] = e.split(":").map(Number);
	return t * 60 + n;
};
function Ve({ getHass: e, device: t, channel: n, limits: r, mode: i, preheatFor: a, demandFor: o, source: s }) {
	let [c, l] = (0, d.useState)({}), [u, f] = (0, d.useState)({}), [h, g] = (0, d.useState)("monday"), [v, y] = (0, d.useState)({ kind: "idle" }), [b, x] = (0, d.useState)(!1), C = t?.entry_id, w = n === "water", T = JSON.stringify(c) !== JSON.stringify(u), E = s?.noun ?? "receiver", D = (0, d.useCallback)(async () => {
		y({
			kind: "busy",
			text: `Reading from the ${E}…`
		}), x(!0), s?.onReading?.(!0);
		try {
			let t = s ? await s.read() : await e().callWS({
				type: "hive_local/get",
				entry_id: C,
				channel: n
			}), r = t.rewrite ?? [], i = r.length ? Object.fromEntries(Object.entries(t.schedule).filter(([e]) => !r.includes(e))) : t.schedule;
			r.length && !t.note && (t.note = `${r.map(ze).join(", ")} ${r.length === 1 ? "was" : "were"} written by an older Hive Local in a way the receiver doesn't take as off, so the water may come on in an off slot. Save to write ${r.length === 1 ? "it" : "them"} again.`), l(t.edited ?? t.schedule), f(t.edited ? t.schedule : i);
			let a = Object.keys(t.schedule).length;
			y(t.complete && t.note ? {
				kind: "ok",
				text: t.note
			} : t.complete ? {
				kind: "ok",
				text: `Schedule read from the ${E}`
			} : a ? {
				kind: "error",
				text: `Only got ${a}/7 days — try reading again`
			} : {
				kind: "error",
				text: s ? `No reply from the ${E}. They sleep between check-ins: press a valve's dial to wake it and try again.` : "No reply. On Zigbee2MQTT, check the receiver's friendly name; on ZHA, check the receiver is online."
			});
		} catch (e) {
			y({
				kind: "error",
				text: S(e)
			});
		} finally {
			x(!1), s?.onReading?.(!1);
		}
	}, [
		C,
		n,
		e,
		E
	]);
	(0, d.useEffect)(() => {
		D();
	}, [D]), (0, d.useEffect)(() => {
		if (v.kind !== "ok") return;
		let e = setTimeout(() => y({ kind: "idle" }), 4e3);
		return () => clearTimeout(e);
	}, [v]);
	let O = async () => {
		let t = Object.fromEntries(_.filter((e) => JSON.stringify(c[e]) !== JSON.stringify(u[e]) && c[e]?.length).map((e) => [e, c[e]]));
		if (Object.keys(t).length) {
			y({
				kind: "busy",
				text: `Writing to the ${E}…`
			});
			try {
				let r = s ? await s.write(t) : await e().callWS({
					type: "hive_local/set",
					entry_id: C,
					channel: n,
					schedule: t
				}), i = {
					...c,
					...r.schedule
				};
				l(i), f(i);
				let a = Object.keys(r.schedule).map((e) => e[0].toUpperCase() + e.slice(1, 3));
				y({
					kind: r.error ? "error" : "ok",
					text: r.note ?? `Wrote ${a.join(", ")}. Read back to confirm the ${E} kept it.`
				});
			} catch (e) {
				y({
					kind: "error",
					text: S(e)
				});
			}
		}
	}, k = c[h] ?? [], ee = r.max_transitions, A = (e) => l((t) => ({
		...t,
		[h]: [...e].sort((e, t) => Be(e.time) - Be(t.time))
	})), te = () => {
		let e = k[k.length - 1], t = e ? He(k, Be(e.time) + 60) : "06:00", n = w ? r.water_on : e?.setpoint ?? 20;
		A([...k, {
			time: t,
			setpoint: n
		}]);
	}, j = (e) => l((t) => {
		let n = { ...t };
		for (let t of e) n[t] = k.map((e) => ({ ...e }));
		return n;
	}), M = (0, d.useMemo)(() => {
		let e = Object.values(c).flat().map((e) => e.setpoint).filter((e) => e > r.heat_min);
		return {
			lo: Math.min(15, ...e),
			hi: Math.max(24, ...e)
		};
	}, [c, r.heat_min]), ne = _[((/* @__PURE__ */ new Date()).getDay() + 6) % 7], [re, ie] = (0, d.useState)(null), [ae, oe] = (0, d.useState)(!1), [se, ce] = (0, d.useState)(null), le = s?.library ?? (C ? {
		entry_id: C,
		channel: n ?? "heat"
	} : null), ue = (0, d.useRef)(null), [de, fe] = (0, d.useState)({
		left: !1,
		right: !1
	});
	(0, d.useEffect)(() => {
		let e = ue.current;
		if (!e) return;
		let t = () => fe({
			left: e.scrollLeft > 4,
			right: e.scrollLeft + e.clientWidth < e.scrollWidth - 4
		});
		t(), e.addEventListener("scroll", t, { passive: !0 });
		let n = new ResizeObserver(t);
		n.observe(e);
		for (let t of e.children) n.observe(t);
		return () => {
			e.removeEventListener("scroll", t), n.disconnect();
		};
	}, [le != null]);
	let pe = (e) => ue.current?.scrollBy({
		left: e * ue.current.clientWidth * .7,
		behavior: "smooth"
	}), me = (e, t) => {
		l((t) => ({
			...t,
			...e
		})), ie(null), ce(null), y({
			kind: "ok",
			text: `${t}. Check it, then Save to write it to the ${E}.`
		});
	}, he = _.filter((e) => JSON.stringify(c[e]) !== JSON.stringify(u[e])), ge = _[(_.indexOf(h) + 1) % 7], _e = (c[ge] ?? [])[0]?.time, N = (e) => w ? e.setpoint < r.water_on : Ge(e.setpoint, r), P = "Stored on the receiver, so it keeps running without Home Assistant.";
	return s?.statusLine ? P = s.statusLine : i === "schedule" ? P = "Your schedule is running." : i === "manual" ? P = `Your schedule isn't being used: ${w ? "hot water is always on" : "heating is on Manual"}.` : i === "off" ? P = `Your schedule isn't being used: ${w ? "hot water" : "heating"} is off.` : i === "boost" && a ? P = `Your schedule is running, starting early so it's warm by ${a}.` : i === "boost" && o ? P = `Your schedule is running, with extra heat for ${o}.` : i === "boost" && (P = "Boosting now. Your schedule carries on after the boost."), /* @__PURE__ */ (0, p.jsxs)("div", {
		className: `sched ${s?.embedded ? "embedded" : ""}`,
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "sched-head",
				children: [/* @__PURE__ */ (0, p.jsx)("p", {
					className: "sched-status muted",
					children: P
				}), /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sched-tools-wrap",
					children: [
						de.left && /* @__PURE__ */ (0, p.jsx)("button", {
							className: "sched-more left",
							"aria-label": "Scroll back",
							tabIndex: -1,
							onClick: () => pe(-1),
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-left" })
						}),
						de.right && /* @__PURE__ */ (0, p.jsx)("button", {
							className: "sched-more right",
							"aria-label": "Scroll for more",
							tabIndex: -1,
							onClick: () => pe(1),
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-right" })
						}),
						/* @__PURE__ */ (0, p.jsxs)("div", {
							className: `sched-tools ${de.left ? "more-left" : ""} ${de.right ? "more-right" : ""}`,
							ref: ue,
							children: [
								/* @__PURE__ */ (0, p.jsxs)("button", {
									className: "sched-tool",
									title: `Read from the ${E}`,
									"aria-label": `Read from the ${E}`,
									onClick: D,
									disabled: v.kind === "busy",
									children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "download" }), /* @__PURE__ */ (0, p.jsx)("span", { children: "Read" })]
								}),
								le && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("button", {
									className: "sched-tool",
									title: "Earlier versions",
									"aria-label": "Earlier versions",
									onClick: () => ce("versions"),
									disabled: b,
									children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "history" }), /* @__PURE__ */ (0, p.jsx)("span", { children: "Versions" })]
								}), /* @__PURE__ */ (0, p.jsxs)("button", {
									className: "sched-tool",
									title: "Profiles",
									"aria-label": "Profiles",
									onClick: () => ce("profiles"),
									disabled: b,
									children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "bookmark-outline" }), /* @__PURE__ */ (0, p.jsx)("span", { children: "Profiles" })]
								})] }),
								/* @__PURE__ */ (0, p.jsxs)("div", {
									className: "sched-copy",
									children: [/* @__PURE__ */ (0, p.jsxs)("button", {
										className: "sched-tool",
										title: `Copy ${ze(h)} to…`,
										"aria-label": `Copy ${ze(h)} to…`,
										"aria-expanded": ae,
										onClick: () => oe(!ae),
										disabled: b || !k.length,
										children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "content-copy" }), /* @__PURE__ */ (0, p.jsx)("span", { children: "Copy day" })]
									}), ae && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsx)("div", {
										className: "sched-menu-backdrop",
										onClick: () => oe(!1)
									}), /* @__PURE__ */ (0, p.jsxs)("div", {
										className: "sched-menu",
										role: "menu",
										children: [
											/* @__PURE__ */ (0, p.jsxs)("button", {
												role: "menuitem",
												onClick: () => {
													oe(!1), j(Le);
												},
												children: [
													"Copy ",
													ze(h),
													" to weekdays"
												]
											}),
											/* @__PURE__ */ (0, p.jsxs)("button", {
												role: "menuitem",
												onClick: () => {
													oe(!1), j(Re);
												},
												children: [
													"Copy ",
													ze(h),
													" to the weekend"
												]
											}),
											/* @__PURE__ */ (0, p.jsxs)("button", {
												role: "menuitem",
												onClick: () => {
													oe(!1), j([..._]);
												},
												children: [
													"Copy ",
													ze(h),
													" to every day"
												]
											})
										]
									})] })]
								})
							]
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "sched-days",
				role: "tablist",
				"aria-label": "Day",
				children: _.map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
					role: "tab",
					"aria-selected": e === h,
					"aria-label": e,
					className: `sched-day ${e === h ? "on" : ""} ${e === ne ? "today" : ""}`,
					onClick: () => {
						g(e), ie(null);
					},
					children: [e[0].toUpperCase(), he.includes(e) && /* @__PURE__ */ (0, p.jsx)("i", {
						className: "sched-dot",
						"aria-label": "changed"
					})]
				}, e))
			}),
			v.text && v.kind !== "idle" && /* @__PURE__ */ (0, p.jsx)("div", {
				className: `status ${v.kind}`,
				children: v.text
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "sched-list",
				children: [
					k.length === 0 && /* @__PURE__ */ (0, p.jsxs)("p", {
						className: "muted sched-empty",
						children: [
							"Nothing scheduled on ",
							h[0].toUpperCase() + h.slice(1),
							" yet."
						]
					}),
					k.map((e, t) => {
						let n = k[t + 1]?.time ?? (_e ? `${_e} (${ze(ge)})` : "00:00"), i = N(e);
						return /* @__PURE__ */ (0, p.jsxs)("button", {
							className: "slot",
							onClick: () => ie(t),
							disabled: b,
							children: [
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: `slot-badge ${i ? "off" : ""}`,
									style: i ? void 0 : { borderColor: w ? "var(--hl-brand)" : Ue(e.setpoint, M, r) },
									children: i ? /* @__PURE__ */ (0, p.jsx)(m, { name: w ? "power" : "snowflake" }) : w ? "On" : `${e.setpoint}°`
								}),
								/* @__PURE__ */ (0, p.jsxs)("span", {
									className: "slot-time",
									children: [
										e.time,
										" – ",
										n
									]
								}),
								/* @__PURE__ */ (0, p.jsx)(m, {
									name: "chevron-right",
									className: "slot-chev"
								})
							]
						}, t);
					}),
					/* @__PURE__ */ (0, p.jsxs)("button", {
						className: "slot slot-add",
						onClick: () => {
							te(), ie(k.length);
						},
						disabled: b || k.length >= ee,
						children: [/* @__PURE__ */ (0, p.jsx)("span", {
							className: "slot-badge add",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
						}), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "slot-time",
							children: k.length >= ee ? `${ee} times a day at most` : "Add a time"
						})]
					})
				]
			}),
			T && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "sched-save",
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, {
						name: "pencil-outline",
						className: "sched-save-icon"
					}),
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sched-changed",
						title: `Changed: ${he.map(ze).join(", ")}`,
						children: "Unsaved changes"
					}),
					/* @__PURE__ */ (0, p.jsx)("button", {
						className: "sched-undo",
						onClick: () => {
							l(u), ie(null);
						},
						disabled: b,
						children: "Undo"
					}),
					/* @__PURE__ */ (0, p.jsx)("button", {
						className: "sched-write",
						onClick: O,
						disabled: v.kind === "busy",
						children: "Save"
					})
				]
			}),
			le && se === "versions" && /* @__PURE__ */ (0, p.jsx)(Fe, {
				getHass: e,
				which: le,
				noun: E,
				current: c,
				onRestore: (e, t) => me(e.schedule, `Restored the version from ${t}`),
				onClose: () => ce(null)
			}),
			le && se === "profiles" && /* @__PURE__ */ (0, p.jsx)(Ie, {
				getHass: e,
				which: le,
				current: c,
				onApply: (e) => me(e.schedule, `Applied ${e.name}`),
				onClose: () => ce(null)
			}),
			re != null && k[re] && /* @__PURE__ */ (0, p.jsx)(We, {
				slot: k[re],
				dayName: h[0].toUpperCase() + h.slice(1),
				isWater: w,
				limits: r,
				canDelete: !0,
				onChange: (e) => A(k.map((t, n) => n === re ? e : t)),
				onDelete: () => {
					A(k.filter((e, t) => t !== re)), ie(null);
				},
				onClose: () => ie(null)
			})
		]
	});
}
function He(e, t) {
	let n = new Set(e.map((e) => Be(e.time))), r = Math.min(t, 1410);
	for (; n.has(r) && r < 1439;) r += 15;
	return `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
}
function Ue(e, t, n) {
	if (e <= n.heat_min) return "var(--hl-off-fill)";
	let r = Math.min(1, Math.max(0, (e - t.lo) / Math.max(1, t.hi - t.lo)));
	return `hsl(${Math.round(42 - 34 * r)} ${Math.round(88 + 4 * r)}% ${Math.round(64 - 14 * r)}%)`;
}
function We({ slot: e, dayName: t, isWater: n, limits: r, canDelete: i, onChange: a, onDelete: o, onClose: s }) {
	A(s);
	let c = n ? e.setpoint < r.water_on : Ge(e.setpoint, r), l = (e) => Math.min(r.heat_max, Math.max(5, Math.round(e * 2) / 2)), u = c ? 20 : e.setpoint;
	return /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: s,
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet heat",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": `Edit ${t} at ${e.time}`,
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-title",
					children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: e.time }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted",
						children: t
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "Starts at"
					}), /* @__PURE__ */ (0, p.jsx)("input", {
						className: "sheet-time",
						type: "time",
						value: e.time,
						onChange: (t) => t.target.value && a({
							...e,
							time: t.target.value
						})
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: n ? "Hot water" : "Heating"
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "sheet-lengths",
						children: [/* @__PURE__ */ (0, p.jsx)("button", {
							className: c ? "" : "on",
							onClick: () => a({
								...e,
								setpoint: n ? r.water_on : u
							}),
							children: n ? "On" : "Heat to"
						}), /* @__PURE__ */ (0, p.jsx)("button", {
							className: c ? "on" : "",
							onClick: () => a({
								...e,
								setpoint: n ? r.water_off : r.frost ?? r.heat_min
							}),
							children: "Off"
						})]
					})]
				}),
				!n && !c && /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sheet-field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "sheet-label",
						children: "Temperature"
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "sheet-temp",
						children: [
							/* @__PURE__ */ (0, p.jsx)("button", {
								className: "round sheet-step",
								onClick: () => a({
									...e,
									setpoint: l(e.setpoint - .5)
								}),
								"aria-label": "Lower",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "minus" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "sheet-temp-value",
								children: [e.setpoint.toFixed(1), "°"]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								className: "round sheet-step",
								onClick: () => a({
									...e,
									setpoint: l(e.setpoint + .5)
								}),
								"aria-label": "Raise",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
							})
						]
					})]
				}),
				!n && c && /* @__PURE__ */ (0, p.jsx)("p", {
					className: "muted small sheet-note",
					children: r.frost == null ? "Off means the thermostat only keeps the house above its frost protection temperature." : `Off holds the room at frost protection, ${r.frost}° (a Hive valve can't switch off). Change it in Settings → Receiver.`
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "sheet-go",
					onClick: s,
					children: "Done"
				}),
				i && /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "ghost sheet-cancel danger-text",
					onClick: o,
					children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "delete-outline" }), " Remove this time"]
				})
			]
		})
	});
}
function Ge(e, t) {
	return e <= t.heat_min || t.frost != null && e === t.frost;
}
// src/Insights.tsx
var Ke = (e) => e.toFixed(1);
function qe({ insights: e }) {
	if (!e) return null;
	let { short: t, cooling: n, warming: r, cooling_compare: i, warming_compare: a } = e;
	if (!t && n == null && r == null) return null;
	let o = null;
	i && (o = e.cools_fast ? `${i.ratio >= 1.9 ? `About ${Math.round(i.ratio)} times` : `${i.ratio.toFixed(1)}×`} as fast as the ${i.room}: worth checking for draughts or gaps.` : i.rank === "slowest" ? "It holds its heat best of your rooms." : `The ${i.room} cools ${Ke(i.rate)}° an hour.`);
	let s = null;
	return a?.rank === "slowest" ? s = "The slowest of your rooms to warm up." : a?.rank === "fastest" && (s = "The quickest of your rooms to warm up."), /* @__PURE__ */ (0, p.jsxs)("section", {
		className: "insights",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "insights-head",
				children: [/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "lightbulb-on-outline" })
				}), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "target-label",
					children: "Insights"
				})]
			}),
			t && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "insight",
				children: [/* @__PURE__ */ (0, p.jsxs)("b", {
					className: "warn",
					children: [
						"Hasn't reached ",
						t.target,
						"° on ",
						t.days,
						" of the last ",
						t.of,
						" days"
					]
				}), /* @__PURE__ */ (0, p.jsxs)("span", {
					className: "muted small",
					children: [
						"After two hours of heating it stays about ",
						Ke(t.shortfall),
						"° short. Check the radiator gets hot all over (bleed it if the top stays cold), and that the valve's pin isn't stuck."
					]
				})]
			}),
			n != null && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "insight",
				children: [/* @__PURE__ */ (0, p.jsxs)("b", { children: [
					"Cools ",
					Ke(n),
					"° an hour"
				] }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: o ?? "With the boiler off."
				})]
			}),
			r != null && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "insight",
				children: [/* @__PURE__ */ (0, p.jsxs)("b", { children: [
					"Warms ",
					Ke(r),
					"° an hour"
				] }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: s ?? "With its valves open and the boiler firing."
				})]
			})
		]
	});
}
// src/Stats.tsx
var Je = [
	{
		id: 1,
		label: "D",
		name: "Day"
	},
	{
		id: 7,
		label: "W",
		name: "Week"
	},
	{
		id: 30,
		label: "M",
		name: "Month"
	}
], Ye = 3e5, Xe = (e) => {
	let t = Math.round(e);
	return t < 60 ? `${t}m` : t % 60 ? `${Math.floor(t / 60)}h ${t % 60}m` : `${t / 60}h`;
}, Ze = (e, t, n = 2) => {
	try {
		return e.toLocaleString([], {
			style: "currency",
			currency: t,
			maximumFractionDigits: n,
			minimumFractionDigits: 2
		});
	} catch {
		return `${e.toFixed(n)} ${t}`;
	}
}, Qe = (e, t) => Ze(e, t, 4), $e = (e, t) => (/* @__PURE__ */ new Date(e * 1e3)).toLocaleDateString([], t), et = (e) => (/* @__PURE__ */ new Date(e * 1e3)).toLocaleTimeString([], {
	hour: "2-digit",
	minute: "2-digit"
});
function tt(e, t, n) {
	if (n === 1) return $e(e, {
		weekday: "short",
		day: "numeric",
		month: "short"
	});
	let r = t - 86400, i = /* @__PURE__ */ new Date(e * 1e3), a = /* @__PURE__ */ new Date(r * 1e3), o = (e) => e.toLocaleDateString([], { month: "short" });
	return i.getMonth() === a.getMonth() ? `${i.getDate()}–${a.getDate()} ${o(a)}` : `${i.getDate()} ${o(i)} – ${a.getDate()} ${o(a)}`;
}
var nt = (e) => e.filter((e) => e != null);
function rt(e) {
	if (e.period === 1) {
		let t = [];
		for (let n = 0; n < e.series.length; n += 4) {
			let r = e.series.slice(n, n + 4).filter((e) => e.heating != null);
			if (!r.length) continue;
			let i = nt(r.map((e) => e.current)), a = nt(e.series.slice(n, n + 4).map((e) => e.outdoor));
			t.push({
				key: e.series[n].t,
				label: [et(e.series[n].t), ""],
				minutes: r.reduce((e, t) => e + (t.heating ?? 0) * 15, 0),
				avg: i.length ? i.reduce((e, t) => e + t, 0) / i.length : null,
				min: i.length ? Math.min(...i) : null,
				max: i.length ? Math.max(...i) : null,
				outMin: a.length ? Math.min(...a) : null,
				outMax: a.length ? Math.max(...a) : null
			});
		}
		return t.reverse();
	}
	return e.days.filter((e) => e.heating_minutes != null).map((e) => ({
		key: e.start,
		label: [$e(e.start, { weekday: "short" }), $e(e.start, { day: "numeric" })],
		minutes: e.heating_minutes,
		avg: e.temp_avg,
		min: e.temp_min,
		max: e.temp_max,
		outMin: e.outdoor_min,
		outMax: e.outdoor_max
	})).reverse();
}
function it({ getHass: e, devices: t, channel: n, roomId: r }) {
	let i = (0, d.useContext)(ve), a = n ?? (r ? "heat" : void 0), [o, s] = (0, d.useState)(t[0]?.entry_id), c = t.find((e) => e.entry_id === o) ?? t[0], l = a ?? "heat", [u, f] = (0, d.useState)(7), [h, g] = (0, d.useState)("time"), [_, v] = (0, d.useState)(0), [y, b] = (0, d.useState)(null), [C, w] = (0, d.useState)(""), [T, E] = (0, d.useState)(!0), D = l === "water", O = (0, d.useCallback)(() => {
		(c || r) && e().callWS(r ? {
			type: "hive_local/rooms/stats",
			room_id: r,
			days: u,
			offset: _
		} : {
			type: "hive_local/stats",
			entry_id: c.entry_id,
			channel: l,
			days: u,
			offset: _
		}).then((e) => {
			b(e), w("");
		}).catch((e) => {
			x(e) || w(S(e));
		}).finally(() => E(!1));
	}, [
		e,
		c,
		l,
		u,
		_,
		r
	]);
	if ((0, d.useEffect)(() => {
		let t = e().connection;
		return t.addEventListener?.("ready", O), () => t.removeEventListener?.("ready", O);
	}, [e, O]), (0, d.useEffect)(() => {
		if (E(!0), O(), _) return;
		let e = setInterval(O, Ye);
		return () => clearInterval(e);
	}, [O, _]), !c && !r) return null;
	let k = y && y.period === u && y.offset === _ ? y : null, ee = k ? rt(k) : [], A = u === 1 ? "hour" : "day", te = !D && !!k?.outdoor, j = D ? null : k?.cost ?? null, M = D || h === "cost" && !j && k ? "time" : h;
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "history",
		children: [
			!a && /* @__PURE__ */ (0, p.jsx)("h2", {
				className: "history-title",
				children: "Heating history"
			}),
			!a && t.length > 1 && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "history-tabs",
				role: "tablist",
				children: t.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
					role: "tab",
					"aria-selected": e.entry_id === c.entry_id,
					className: e.entry_id === c.entry_id ? "on" : "",
					onClick: () => {
						s(e.entry_id), v(0);
					},
					children: e.name
				}, e.entry_id))
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "history-controls",
				children: [/* @__PURE__ */ (0, p.jsx)("div", {
					className: "history-toggle",
					role: "radiogroup",
					"aria-label": "Period",
					children: Je.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
						role: "radio",
						"aria-checked": e.id === u,
						"aria-label": e.name,
						title: e.name,
						className: e.id === u ? "on" : "",
						onClick: () => {
							f(e.id), v(0);
						},
						children: e.label
					}, e.id))
				}), !D && /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "history-toggle",
					role: "radiogroup",
					"aria-label": "Show",
					children: [
						/* @__PURE__ */ (0, p.jsx)("button", {
							role: "radio",
							"aria-checked": M === "time",
							title: "Time on",
							"aria-label": "Time on",
							className: `wide ${M === "time" ? "on" : ""}`,
							onClick: () => g("time"),
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "clock-outline" })
						}),
						/* @__PURE__ */ (0, p.jsx)("button", {
							role: "radio",
							"aria-checked": M === "temp",
							title: "Temperature",
							"aria-label": "Temperature",
							className: `wide ${M === "temp" ? "on" : ""}`,
							onClick: () => g("temp"),
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "thermometer" })
						}),
						(j || h === "cost") && /* @__PURE__ */ (0, p.jsx)("button", {
							role: "radio",
							"aria-checked": M === "cost",
							title: "Estimated cost",
							"aria-label": "Estimated cost",
							className: `wide ${M === "cost" ? "on" : ""}`,
							onClick: () => g("cost"),
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "cash" })
						})
					]
				})]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "history-date",
				children: [
					/* @__PURE__ */ (0, p.jsx)("button", {
						className: "round ghost",
						onClick: () => v(_ + 1),
						"aria-label": "Earlier",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-left" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("span", {
						className: "history-range",
						children: [
							/* @__PURE__ */ (0, p.jsx)(m, { name: "calendar-blank-outline" }),
							" ",
							k ? tt(k.start, k.period_end, u) : "…"
						]
					}),
					/* @__PURE__ */ (0, p.jsx)("button", {
						className: "round ghost",
						onClick: () => v(Math.max(0, _ - 1)),
						disabled: _ === 0,
						"aria-label": "Later",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-right" })
					})
				]
			}),
			C && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: C
			}),
			T && !k && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted history-empty",
				children: "Loading…"
			}),
			k && !k.has_data && /* @__PURE__ */ (0, p.jsxs)("p", {
				className: "muted history-empty",
				children: [
					"No history for this ",
					Je.find((e) => e.id === u).name.toLowerCase(),
					". Home Assistant keeps 10 days unless",
					" ",
					/* @__PURE__ */ (0, p.jsx)("code", { children: "purge_keep_days" }),
					" is raised."
				]
			}),
			k?.has_data && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
				/* @__PURE__ */ (0, p.jsx)(ot, {
					data: k,
					metric: M,
					water: D,
					room: !!r,
					units: A,
					rows: ee,
					cost: j
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "history-rows",
					children: [ee.length > 0 && !D && /* @__PURE__ */ (0, p.jsxs)("div", {
						className: `history-key muted small ${te ? "with-outdoor" : ""}`,
						children: [te && /* @__PURE__ */ (0, p.jsxs)("span", {
							title: "Outside temperature",
							children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "weather-partly-cloudy" }), " Outside"]
						}), /* @__PURE__ */ (0, p.jsxs)("span", {
							title: "Lowest and highest room temperature",
							children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "thermometer" }), " Low · high"]
						})]
					}), ee.map((e) => /* @__PURE__ */ (0, p.jsx)(lt, {
						row: e,
						metric: M,
						water: D,
						outdoor: te,
						cost: j,
						scale: at(ee, M, u)
					}, e.key))]
				}),
				M === "cost" && j && /* @__PURE__ */ (0, p.jsxs)("p", {
					className: "history-hint muted small",
					children: [
						"An estimate: the boiler's time on × ",
						j.kw.toFixed(1),
						" kW × ",
						Qe(j.price, j.currency),
						" per kWh, at today's price.",
						" ",
						j.basis === "meter" ? "The kW is the boiler's average while on, learned from your gas meter." : `The kW is 40% of the boiler's ${j.boiler_kw ?? "?"} kW rating, as a modulating boiler rarely runs flat out.${i ? "" : " Pick a gas meter in Settings for a closer figure."}`
					]
				}),
				r && /* @__PURE__ */ (0, p.jsx)(qe, { insights: k.insights }),
				!D && !i && k.outdoor_entity == null && /* @__PURE__ */ (0, p.jsx)("p", {
					className: "history-hint muted small",
					children: "To see the temperature outside here, pick a weather entity or outdoor sensor in the Settings tab."
				})
			] })
		]
	});
}
function at(e, t, n) {
	if (t === "time" || t === "cost") return {
		lo: 0,
		hi: Math.max(60, ...e.map((e) => e.minutes ?? 0))
	};
	let r = e.map((e) => e.avg).filter((e) => e != null), i = r.length ? Math.floor(Math.min(...r)) - 2 : 10, a = r.length ? Math.ceil(Math.max(...r)) : 25;
	return {
		lo: i,
		hi: Math.max(a, i + 4)
	};
}
function ot({ data: e, metric: t, water: n, room: r, units: i, rows: a, cost: o }) {
	let s = Math.max(1, a.filter((e) => e.minutes != null).length), c = e.previous, l = !!c?.has_data && c.known_minutes >= .5 * e.known_minutes, u = l ? e.heating_minutes - c.heating_minutes : 0, d = e.temperature, f = (e) => o ? Ze(e / 60 * o.per_hour, o.currency) : "–", [m, h, g, _] = t === "cost" ? [
		"Estimated cost",
		f(e.heating_minutes),
		`Average per ${i}`,
		f(e.heating_minutes / s)
	] : t === "time" ? [
		n ? "Hot water on" : r ? "Valves heating" : "Boiler on",
		Xe(e.heating_minutes),
		`Average per ${i}`,
		Xe(e.heating_minutes / s)
	] : [
		"Average",
		d.avg == null ? "–" : `${d.avg.toFixed(1)}°`,
		"Lowest – highest",
		d.min != null && d.max != null ? `${d.min.toFixed(1)}–${d.max.toFixed(1)}°` : "–"
	];
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("div", {
		className: "history-summary",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", { children: [/* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted",
				children: m
			}), /* @__PURE__ */ (0, p.jsx)("b", { children: h })] }),
			/* @__PURE__ */ (0, p.jsx)("i", {}),
			/* @__PURE__ */ (0, p.jsxs)("div", { children: [/* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted",
				children: g
			}), /* @__PURE__ */ (0, p.jsx)("b", { children: _ })] })
		]
	}), /* @__PURE__ */ (0, p.jsxs)("p", {
		className: "history-note muted small",
		children: [
			t === "time" && l && (Math.abs(u) < 1 ? "Same as the period before · " : `${Xe(Math.abs(u))} ${u > 0 ? "more" : "less"} than the period before · `),
			t === "cost" && o && l && (Math.abs(u) < 1 ? "Same as the period before · " : `${f(Math.abs(u))} ${u > 0 ? "more" : "less"} than the period before · `),
			r ? "Started heating" : "Fired up",
			" ",
			e.cycles,
			" time",
			e.cycles === 1 ? "" : "s",
			e.boosts ? ` · ${e.boosts} boost${e.boosts === 1 ? "" : "s"}` : "",
			t === "temp" && e.target_avg != null ? ` · average target ${e.target_avg.toFixed(1)}°` : "",
			!n && st(e)
		]
	})] });
}
function st(e) {
	let t = e.outdoor?.avg;
	if (t == null) return "";
	let n = e.previous?.outdoor_avg, r = n == null ? null : t - n, i = r == null ? "" : Math.abs(r) < .5 ? ", about the same as the period before" : `, ${Math.abs(r).toFixed(0)}° ${r < 0 ? "colder" : "milder"} than the period before`;
	return ` · ${t.toFixed(0)}° outside${i}`;
}
function ct(e, t) {
	if (e == null || t == null) return "–";
	let [n, r] = [e.toFixed(0), t.toFixed(0)];
	return n === r ? `${n}°` : `${n}–${r}°`;
}
function lt({ row: e, metric: t, water: n, outdoor: r, cost: i, scale: a }) {
	let o = t === "temp" ? e.avg : e.minutes, s = o == null ? "–" : t === "time" ? Xe(o) : t === "cost" && i ? Ze(o / 60 * i.per_hour, i.currency) : `${o.toFixed(1)}°`, c = o == null ? 0 : Math.max(.02, Math.min(1, (o - a.lo) / (a.hi - a.lo || 1)));
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: `history-row ${r ? "with-outdoor" : ""}`,
		children: [
			/* @__PURE__ */ (0, p.jsxs)("span", {
				className: "history-day",
				children: [
					e.label[0],
					" ",
					/* @__PURE__ */ (0, p.jsx)("span", { children: e.label[1] })
				]
			}),
			/* @__PURE__ */ (0, p.jsxs)("span", {
				className: "history-bar",
				children: [o != null && o > 0 && /* @__PURE__ */ (0, p.jsx)("i", { style: { width: `${c * 100}%` } }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "history-value",
					children: s
				})]
			}),
			r && /* @__PURE__ */ (0, p.jsx)("span", {
				className: "history-outdoor",
				title: "Lowest and highest outside temperature",
				children: ct(e.outMin, e.outMax)
			}),
			!n && /* @__PURE__ */ (0, p.jsxs)("span", {
				className: "history-temps",
				title: "Lowest and highest room temperature",
				children: [e.min == null ? "–" : `${e.min.toFixed(0)}°`, /* @__PURE__ */ (0, p.jsx)("span", { children: e.max == null ? "–" : `${e.max.toFixed(0)}°` })]
			})
		]
	});
}
// src/DevicePage.tsx
function ut({ getHass: e, device: t, channel: n, info: r, limits: i, showDevice: a, tab: o, onTab: s, onBack: c }) {
	let l = (0, d.useContext)(ve), [u, f] = (0, d.useState)(o === "schedule");
	(0, d.useEffect)(() => {
		o === "schedule" && f(!0);
	}, [o]);
	let m = r?.status, h = [a ? t.name : null, m ? r?.holiday && (m.mode !== "boost" || r.holiday.holding) ? ee(r.holiday.until) : m.mode === "schedule" ? "On schedule" : m.mode === "boost" ? r?.preheat?.active_for ? `Pre-heating for ${r.preheat.active_for}` : r?.demand?.active ? `Heating for ${O(r.demand.rooms)}` : "Boosting" : m.mode === "off" ? "Off" : n === "water" ? "Always on" : "Manual" : "Waiting for the receiver"].filter(Boolean).join(" · ");
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "device-page",
		children: [
			/* @__PURE__ */ (0, p.jsx)(P, {
				title: v[n],
				subtitle: h,
				tab: o,
				onTab: s,
				onBack: c
			}),
			o === "control" && /* @__PURE__ */ (0, p.jsx)(ge, {
				getHass: e,
				device: t,
				channel: n,
				info: r,
				showDevice: !1,
				limits: i,
				page: !0
			}),
			o === "control" && n === "heat" && r?.preheat && /* @__PURE__ */ (0, p.jsx)(Se, {
				getHass: e,
				device: t,
				info: r.preheat
			}),
			u && /* @__PURE__ */ (0, p.jsx)("div", {
				hidden: o !== "schedule",
				children: l ? /* @__PURE__ */ (0, p.jsx)("p", {
					className: "muted read-only-note",
					children: "Schedules are read from the devices, which needs permission to change the heating."
				}) : /* @__PURE__ */ (0, p.jsx)(Ve, {
					getHass: e,
					device: t,
					channel: n,
					limits: i,
					mode: m?.mode === "boost" && r?.demand?.on_manual ? "manual" : m?.mode ?? null,
					preheatFor: m?.mode === "boost" ? r?.preheat?.active_for ?? null : null,
					demandFor: m?.mode === "boost" && r?.demand?.active && !r.demand.on_manual ? O(r.demand.rooms) : null
				})
			}),
			o === "history" && /* @__PURE__ */ (0, p.jsx)(it, {
				getHass: e,
				devices: [t],
				channel: n
			})
		]
	});
}
// src/Devices.tsx
var dt = 20, ft = 6e4;
function pt({ getHass: e, devices: t, status: n, onOpenDevice: r }) {
	let [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(""), [c, l] = (0, d.useState)(!1), u = (0, d.useCallback)(() => {
		e().callWS({ type: "hive_local/rooms/valves" }).then((e) => a(e.valves)).catch((e) => s(S(e)));
	}, [e]);
	(0, d.useEffect)(() => {
		u();
		let e = setInterval(u, ft);
		return () => clearInterval(e);
	}, [u]);
	let f = t.length > 1;
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "stack devices-page",
		children: [
			/* @__PURE__ */ (0, p.jsx)("h2", {
				className: "history-title",
				children: "Devices"
			}),
			o && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: o
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "device-grid",
				children: [t.map((e) => /* @__PURE__ */ (0, p.jsx)(_t, {
					device: e,
					status: n,
					onOpen: (t) => r(e.entry_id, t)
				}, e.entry_id)), i?.map((e) => /* @__PURE__ */ (0, p.jsx)(vt, { valve: e }, e.entity_id))]
			}),
			i && !i.length && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted",
				children: "No radiator valves yet. Pair them with ZHA or Zigbee2MQTT and they'll show up here."
			}),
			f && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted small",
				children: "Each receiver is a heating zone."
			}),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "fab-wrap write",
				children: /* @__PURE__ */ (0, p.jsx)("button", {
					className: "fab",
					"aria-label": "Add a device",
					onClick: () => l(!0),
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
				})
			}),
			c && /* @__PURE__ */ (0, p.jsx)(yt, { onClose: () => l(!1) })
		]
	});
}
var mt = {
	z2m: "Zigbee2MQTT",
	zha: "ZHA"
};
function ht({ items: e }) {
	return /* @__PURE__ */ (0, p.jsx)("div", {
		className: "facts",
		children: e.map((e) => /* @__PURE__ */ (0, p.jsxs)("span", {
			className: `fact ${e.warn ? "warn" : ""}`,
			children: [
				/* @__PURE__ */ (0, p.jsx)(m, { name: e.icon }),
				" ",
				e.text
			]
		}, e.text))
	});
}
function gt({ online: e, text: t }) {
	return /* @__PURE__ */ (0, p.jsxs)("span", {
		className: `online ${e ? "" : "no"}`,
		children: [/* @__PURE__ */ (0, p.jsx)("i", {}), t ?? (e ? "Online" : "Not responding")]
	});
}
function _t({ device: e, status: t, onOpen: n }) {
	let r = e.channels.some((n) => t[e.entry_id]?.[n]?.status);
	return /* @__PURE__ */ (0, p.jsxs)("section", {
		className: "card hw",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "hw-head",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "radiator" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "device-name",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsxs)("span", {
							className: "muted small",
							children: ["Hive receiver", e.model ? ` · ${e.model}` : ""]
						})]
					}),
					/* @__PURE__ */ (0, p.jsx)(gt, {
						online: r,
						text: r ? "Online" : "Waiting"
					})
				]
			}),
			/* @__PURE__ */ (0, p.jsx)(ht, { items: [{
				icon: "zigbee",
				text: mt[e.transport ?? "z2m"]
			}, {
				icon: "fire",
				text: e.channels.includes("water") ? "Heating and hot water" : "Heating only"
			}] }),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "hw-links",
				children: e.channels.map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "hw-link",
					onClick: () => n(e),
					children: [
						v[e],
						" ",
						/* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-right" })
					]
				}, e))
			})
		]
	});
}
function vt({ valve: e }) {
	let t = e.battery != null && !Number.isNaN(Number(e.battery)) ? Number(e.battery) : null, n = t != null && t < dt;
	return /* @__PURE__ */ (0, p.jsxs)("section", {
		className: `card hw ${e.available ? "" : "off"}`,
		children: [/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "hw-head",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "thermostat" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "device-name",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: e.kind === "sonoff_trvzb" ? "Sonoff TRVZB radiator valve" : "Hive radiator valve"
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)(gt, { online: e.available })
			]
		}), /* @__PURE__ */ (0, p.jsx)(ht, { items: [
			{
				icon: "home-outline",
				text: e.room ?? "Not in a room"
			},
			...t == null ? [] : [{
				icon: n ? "battery-alert-variant-outline" : "battery-high",
				text: `Battery ${t}%`,
				warn: n
			}],
			...e.available && e.current_temperature != null ? [{
				icon: "thermometer",
				text: `${Number(e.current_temperature).toFixed(1)}° now`
			}] : []
		] })]
	});
}
function yt({ onClose: e }) {
	let [t, n] = (0, d.useState)(!1);
	return A(e), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: e,
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet heat",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": "Add a device",
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsx)("div", {
					className: "sheet-title",
					children: /* @__PURE__ */ (0, p.jsx)("h2", { children: "Add a device" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "add-options",
					children: [/* @__PURE__ */ (0, p.jsxs)("button", {
						className: "add-option",
						onClick: () => {
							history.pushState(null, "", "/config/integrations/dashboard/add?domain=hive_local"), window.dispatchEvent(new CustomEvent("location-changed")), e();
						},
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "device-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "radiator" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "add-text",
								children: [/* @__PURE__ */ (0, p.jsx)("b", { children: "Hive receiver" }), /* @__PURE__ */ (0, p.jsx)("span", {
									className: "muted small",
									children: "A boiler receiver (another heating zone). Opens Home Assistant's setup for Hive Local."
								})]
							}),
							/* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-right" })
						]
					}), /* @__PURE__ */ (0, p.jsxs)("button", {
						className: "add-option",
						onClick: () => n(!t),
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "device-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "thermostat" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "add-text",
								children: [/* @__PURE__ */ (0, p.jsx)("b", { children: "Radiator valve" }), /* @__PURE__ */ (0, p.jsx)("span", {
									className: "muted small",
									children: t ? "Pair it first (Settings → Devices & services): with ZHA or Zigbee2MQTT. It then appears here, and you can put it in a room in the Settings tab." : "A Hive radiator valve (UK7004240) or a Sonoff TRVZB."
								})]
							}),
							/* @__PURE__ */ (0, p.jsx)(m, { name: t ? "chevron-up" : "chevron-down" })
						]
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "ghost sheet-cancel",
					onClick: e,
					children: "Close"
				})
			]
		})
	});
}
// src/RoomEditor.tsx
var bt = 8;
function xt({ getHass: e, valves: t, info: n, roomName: r, thisRoom: i, chosen: a, onToggle: o }) {
	let [s, c] = (0, d.useState)(null), [l, u] = (0, d.useState)(null), f = (0, d.useRef)(void 0);
	(0, d.useEffect)(() => () => window.clearTimeout(f.current), []);
	let [h, g] = (0, d.useState)(""), _ = t.length > bt, v = h.trim().toLowerCase(), y = r.trim().toLowerCase(), b = (e) => !!y && (e.area ?? "").toLowerCase() === y, x = (e) => {
		let t = n.get(e.entity_id)?.room;
		return t && t !== i ? t : null;
	}, [C] = (0, d.useState)(() => new Set(a)), w = (e) => C.has(e.entity_id) ? 0 : b(e) ? 1 : x(e) ? 3 : 2, T = [...t].sort((e, t) => w(e) - w(t)), E = v ? T.filter((e) => e.name.toLowerCase().includes(v) || (e.area ?? "").toLowerCase().includes(v)) : T, D = async (t) => {
		u(null), c(t.entity_id);
		try {
			await e().callWS({
				type: "hive_local/rooms/identify",
				entity_id: t.entity_id
			}), u({
				kind: "ok",
				text: `${t.name} is flashing its light.`
			}), window.clearTimeout(f.current), f.current = window.setTimeout(() => {
				c(null), u(null);
			}, 1e4);
		} catch (e) {
			c(null), u({
				kind: "error",
				text: S(e)
			});
		}
	};
	return t.length ? /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "valve-picker",
		children: [
			_ && /* @__PURE__ */ (0, p.jsxs)("label", {
				className: "valve-search",
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, { name: "magnify" }),
					/* @__PURE__ */ (0, p.jsx)("input", {
						type: "search",
						value: h,
						placeholder: "Search valves or areas",
						"aria-label": "Search valves or areas",
						onChange: (e) => g(e.target.value)
					}),
					h && /* @__PURE__ */ (0, p.jsx)("button", {
						type: "button",
						className: "ghost round",
						"aria-label": "Clear the search",
						onClick: () => g(""),
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "close" })
					})
				]
			}),
			!E.length && v && /* @__PURE__ */ (0, p.jsxs)("span", {
				className: "muted small",
				children: [
					"No valves match \"",
					h.trim(),
					"\"."
				]
			}),
			E.length > 0 && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "valve-list",
				children: E.map((e) => {
					let t = n.get(e.entity_id), r = a.has(e.entity_id), i = t?.battery == null ? null : Number(t.battery), c = i != null && !Number.isNaN(i), l = c && i <= 20, u = x(e);
					return /* @__PURE__ */ (0, p.jsxs)("div", {
						className: `valve-pick ${r ? "on" : ""}`,
						children: [/* @__PURE__ */ (0, p.jsxs)("button", {
							type: "button",
							role: "checkbox",
							"aria-checked": r,
							className: "valve-pick-main",
							onClick: () => o(e.entity_id),
							children: [
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: `valve-check ${r ? "on" : ""}`,
									"aria-hidden": "true",
									children: r && /* @__PURE__ */ (0, p.jsx)(m, { name: "check" })
								}),
								/* @__PURE__ */ (0, p.jsxs)("span", {
									className: "valve-pick-text",
									children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsx)("span", {
										className: "muted small",
										children: [e.area ?? "No area", u ? `in ${u}` : null].filter(Boolean).join(" · ")
									})]
								}),
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: "valve-pick-read small",
									children: t && !t.available ? "Not responding" : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [t?.current_temperature == null ? "" : `${t.current_temperature.toFixed(1)}°`, c && /* @__PURE__ */ (0, p.jsxs)("span", {
										className: l ? "warn" : "",
										children: [
											t?.current_temperature == null ? "" : " · ",
											Math.round(i),
											"%"
										]
									})] })
								})
							]
						}), t?.identify && /* @__PURE__ */ (0, p.jsxs)("button", {
							type: "button",
							className: `valve-find ${s === e.entity_id ? "on" : ""}`,
							onClick: () => D(e),
							disabled: s === e.entity_id,
							"aria-label": `Find ${e.name}: flash its light`,
							children: [
								/* @__PURE__ */ (0, p.jsx)(m, { name: "lightbulb-on-outline" }),
								" ",
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: "valve-find-label",
									children: s === e.entity_id ? "Flashing" : "Find"
								})
							]
						})]
					}, e.entity_id);
				})
			}),
			l && /* @__PURE__ */ (0, p.jsx)("div", {
				className: `status ${l.kind} small`,
				children: l.text
			})
		]
	}) : null;
}
function St(e) {
	let t = e.state === "on";
	return e.device_class === "door" ? t ? "door-open" : "door-closed" : e.device_class === "garage_door" ? t ? "garage-open" : "garage" : t ? "window-open-variant" : "window-closed-variant";
}
function Ct(e) {
	return e.state === "on" ? {
		text: "Open",
		warn: !0
	} : e.state === "off" ? { text: "Closed" } : e.state === "unavailable" || e.state === "unknown" ? { text: "Not responding" } : null;
}
function wt({ candidates: e, chosen: t, onToggle: n, enabled: r, onEnabled: i, method: a, roomName: o }) {
	let s = o.trim().toLowerCase(), c = (e) => t.has(e.entity_id) || !!s && e.area?.toLowerCase() === s, l = e.filter(c), u = e.filter((e) => !c(e)), d = r ? t.size ? {
		icon: "window-open-variant",
		text: "A minute after a sensor opens, the valves go to frost protection until it's closed."
	} : a === "valves" ? {
		icon: "radiator",
		text: "The valves see open windows themselves and close for a while. The boiler won't fire for the room meanwhile."
	} : {
		icon: "thermometer-chevron-down",
		text: "No sensor chosen: if the room cools 1.5° in 5 minutes, the valves go to frost protection for 30 minutes."
	} : {
		icon: "radiator",
		text: "The valves carry on heating. A valve that sees an open window itself still closes."
	}, f = (e) => {
		let r = t.has(e.entity_id), i = Ct(e);
		return /* @__PURE__ */ (0, p.jsx)("div", {
			className: `valve-pick ${r ? "on" : ""}`,
			children: /* @__PURE__ */ (0, p.jsxs)("button", {
				type: "button",
				role: "checkbox",
				"aria-checked": r,
				className: "valve-pick-main",
				onClick: () => n(e.entity_id),
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: `valve-check ${r ? "on" : ""}`,
						"aria-hidden": "true",
						children: r && /* @__PURE__ */ (0, p.jsx)(m, { name: "check" })
					}),
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: `window-kind ${e.state === "on" ? "open" : ""}`,
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: St(e) })
					}),
					/* @__PURE__ */ (0, p.jsxs)("span", {
						className: "valve-pick-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: e.area ?? "No area"
						})]
					}),
					i && /* @__PURE__ */ (0, p.jsx)("span", {
						className: `valve-pick-read small ${i.warn ? "warn" : ""}`,
						children: i.text
					})
				]
			})
		}, e.entity_id);
	};
	return /* @__PURE__ */ (0, p.jsxs)("fieldset", {
		className: "field window-field",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("legend", {
				className: "window-legend",
				children: [/* @__PURE__ */ (0, p.jsxs)("span", { children: ["Open windows", r && t.size > 0 && /* @__PURE__ */ (0, p.jsxs)("span", {
					className: "valve-count",
					children: [
						t.size,
						" sensor",
						t.size === 1 ? "" : "s"
					]
				})] }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "segmented",
					role: "radiogroup",
					"aria-label": "Turn the valves down when a window's open",
					children: [!0, !1].map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
						type: "button",
						role: "radio",
						"aria-checked": r === e,
						className: r === e ? "on" : "",
						onClick: () => i(e),
						children: e ? "On" : "Off"
					}, String(e)))
				})]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: `window-how ${r ? "" : "off"}`,
				children: [/* @__PURE__ */ (0, p.jsx)(m, { name: d.icon }), /* @__PURE__ */ (0, p.jsx)("span", { children: d.text })]
			}),
			r && (e.length > 0 ? /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "valve-list window-list",
				role: "group",
				"aria-label": "Window and door sensors",
				children: [
					l.map(f),
					l.length > 0 && u.length > 0 && /* @__PURE__ */ (0, p.jsx)("div", {
						className: "window-group",
						children: "Other areas"
					}),
					u.map(f)
				]
			}) : /* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted small",
				children: "No window or door sensors in Home Assistant. Add one to know for certain when a window's open."
			}))
		]
	});
}
function Tt({ candidates: e, chosen: t, onToggle: n, roomName: r }) {
	let i = r.trim().toLowerCase(), [a] = (0, d.useState)(() => new Set(t)), o = (e) => a.has(e.entity_id) || !!i && e.area?.toLowerCase() === i, s = e.filter(o), c = e.filter((e) => !o(e)), l = t.size ? t.size === 1 ? "The room temperature is this sensor's reading." : "The room temperature is the average of these. One that stops reporting is left out until it's back." : "None ticked: the average of the valves' own readings.", u = (e) => {
		let r = t.has(e.entity_id);
		return /* @__PURE__ */ (0, p.jsx)("div", {
			className: `valve-pick ${r ? "on" : ""}`,
			children: /* @__PURE__ */ (0, p.jsxs)("button", {
				type: "button",
				role: "checkbox",
				"aria-checked": r,
				className: "valve-pick-main",
				onClick: () => n(e.entity_id),
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: `valve-check ${r ? "on" : ""}`,
						"aria-hidden": "true",
						children: r && /* @__PURE__ */ (0, p.jsx)(m, { name: "check" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("span", {
						className: "valve-pick-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: e.area ?? "No area"
						})]
					}),
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "valve-pick-read small",
						children: e.temperature == null ? "Not responding" : `${e.temperature.toFixed(1)}°`
					})
				]
			})
		}, e.entity_id);
	};
	return /* @__PURE__ */ (0, p.jsxs)("fieldset", {
		className: "field",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("legend", { children: ["Room temperature from", t.size > 1 && /* @__PURE__ */ (0, p.jsxs)("span", {
				className: "valve-count",
				children: ["average of ", t.size]
			})] }),
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted small",
				children: l
			}),
			e.length > 0 ? /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "valve-list window-list",
				role: "group",
				"aria-label": "Temperature sensors",
				children: [
					s.map(u),
					s.length > 0 && c.length > 0 && /* @__PURE__ */ (0, p.jsx)("div", {
						className: "window-group",
						children: "Other areas"
					}),
					c.map(u)
				]
			}) : /* @__PURE__ */ (0, p.jsx)("span", {
				className: "muted small",
				children: "No temperature sensors in Home Assistant."
			})
		]
	});
}
function Et({ dialog: e, label: t, onClose: n, children: r }) {
	return e ? /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => {
			e.stopPropagation(), n();
		},
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet room-sheet room-editor",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": t,
			onClick: (e) => e.stopPropagation(),
			children: [/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }), r]
		})
	}) : /* @__PURE__ */ (0, p.jsx)("section", {
		className: "card room-editor",
		children: r
	});
}
function Dt(e) {
	return /* @__PURE__ */ (0, p.jsx)(Ot, {
		...e,
		dialog: !0
	});
}
function Ot({ getHass: e, room: t, onDone: n, dialog: r }) {
	A(n, !!r);
	let [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(t?.receiver ?? ""), [c, l] = (0, d.useState)(t?.name ?? ""), [u, f] = (0, d.useState)(new Set(t?.valves ?? [])), [h, g] = (0, d.useState)(new Set(t?.sensors ?? [])), [_, v] = (0, d.useState)(t?.sensor_on_valves ?? !0), [y, b] = (0, d.useState)(new Set(t?.windows ?? [])), [x, C] = (0, d.useState)(t?.window_detection ?? !0), [w, T] = (0, d.useState)(!1), [E, D] = (0, d.useState)(!1), [O, k] = (0, d.useState)(""), [ee, te] = (0, d.useState)(/* @__PURE__ */ new Map());
	(0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/rooms/candidates" }).then(a).catch((e) => k(S(e))), e().callWS({ type: "hive_local/rooms/valves" }).then((e) => te(new Map(e.valves.map((e) => [e.entity_id, e])))).catch(() => {});
	}, [e]);
	let j = (i?.receivers.length ?? 0) > 1, M = (i?.valves ?? []).filter((e) => u.has(e.entity_id)), ne = (e) => e.capabilities?.includes("room_sensor") ?? !0, re = M.some(ne), ie = M.every(ne) ? "The valves heat to the room temperature instead of their own reading, taken beside the radiator." : "The Hive valves heat to the room temperature instead of their own reading. A Sonoff TRVZB keeps using its own.", ae = !!t && t.sensors.length === h.size && t.sensors.every((e) => h.has(e)), se = t && ae && _ && (t.sensor_on_valves ?? !0) ? oe(t) : null, ce = async (t) => {
		T(!0), k("");
		try {
			await e().callWS(t), n();
		} catch (e) {
			k(S(e)), T(!1);
		}
	};
	return /* @__PURE__ */ (0, p.jsxs)(Et, {
		dialog: !!r,
		label: t ? `Edit ${t.name}` : "New room",
		onClose: n,
		children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: t ? `Edit ${t.name}` : "New room" }), /* @__PURE__ */ (0, p.jsxs)("form", {
			className: "stack",
			onSubmit: (e) => {
				e.preventDefault(), ce({
					type: "hive_local/rooms/save",
					...t ? { room_id: t.id } : {},
					name: c,
					valves: [...u],
					sensors: [...h],
					receiver: o || null,
					sensor_on_valves: _,
					windows: [...y],
					window_detection: x
				});
			},
			children: [
				/* @__PURE__ */ (0, p.jsxs)("label", {
					className: "field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Name" }), /* @__PURE__ */ (0, p.jsx)("input", {
						id: `room-name-${t?.id ?? "new"}`,
						type: "text",
						value: c,
						maxLength: 40,
						placeholder: "Lounge",
						onChange: (e) => l(e.target.value)
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("fieldset", {
					className: "field",
					children: [
						/* @__PURE__ */ (0, p.jsxs)("legend", { children: ["Radiator valves", u.size > 0 && /* @__PURE__ */ (0, p.jsxs)("span", {
							className: "valve-count",
							children: [u.size, " chosen"]
						})] }),
						!i && !O && /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "Loading…"
						}),
						i && !i.valves.length && /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "No radiator valves found. Pair Hive valves or Sonoff TRVZBs with ZHA or Zigbee2MQTT first."
						}),
						/* @__PURE__ */ (0, p.jsx)(xt, {
							getHass: e,
							valves: i?.valves ?? [],
							info: ee,
							roomName: c,
							thisRoom: t?.name ?? null,
							chosen: u,
							onToggle: (e) => f((t) => {
								let n = new Set(t);
								return n.has(e) ? n.delete(e) : n.add(e), n;
							})
						})
					]
				}),
				i && /* @__PURE__ */ (0, p.jsx)(Tt, {
					candidates: [...i.sensors, ...(t?.sensor_states ?? []).filter((e) => !i.sensors.some((t) => t.entity_id === e.entity_id)).map((e) => ({
						entity_id: e.entity_id,
						name: e.name,
						area: null,
						temperature: null
					}))],
					chosen: h,
					onToggle: (e) => g((t) => {
						let n = new Set(t);
						return n.has(e) ? n.delete(e) : n.add(e), n;
					}),
					roomName: c
				}),
				h.size > 0 && re && /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "sensor-toggle",
					children: [/* @__PURE__ */ (0, p.jsxs)("button", {
						type: "button",
						role: "checkbox",
						"aria-checked": _,
						className: "sensor-toggle-main",
						onClick: () => v((e) => !e),
						children: [/* @__PURE__ */ (0, p.jsx)("span", {
							className: `valve-check ${_ ? "on" : ""}`,
							"aria-hidden": "true",
							children: _ && /* @__PURE__ */ (0, p.jsx)(m, { name: "check" })
						}), /* @__PURE__ */ (0, p.jsxs)("span", {
							className: "valve-pick-text",
							children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Use the room sensor on the valves" }), /* @__PURE__ */ (0, p.jsx)("span", {
								className: "muted small",
								children: ie
							})]
						})]
					}), se && /* @__PURE__ */ (0, p.jsxs)("span", {
						className: `small ${se.warn ? "warn" : "muted"}`,
						children: [se.text, "."]
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)(wt, {
					candidates: i?.windows ?? [],
					chosen: y,
					onToggle: (e) => b((t) => {
						let n = new Set(t);
						return n.has(e) ? n.delete(e) : n.add(e), n;
					}),
					enabled: x,
					onEnabled: C,
					method: t && (t.windows ?? []).length === y.size ? t.window_method ?? null : null,
					roomName: c
				}),
				j && /* @__PURE__ */ (0, p.jsxs)("label", {
					className: "field",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Heated by" }), /* @__PURE__ */ (0, p.jsxs)("select", {
						id: `room-receiver-${t?.id ?? "new"}`,
						value: o,
						onChange: (e) => s(e.target.value),
						children: [/* @__PURE__ */ (0, p.jsx)("option", {
							value: "",
							disabled: !0,
							children: "Choose the receiver for this room's radiators"
						}), i.receivers.map((e) => /* @__PURE__ */ (0, p.jsx)("option", {
							value: e.entry_id,
							children: e.name
						}, e.entry_id))]
					})]
				}),
				O && /* @__PURE__ */ (0, p.jsx)("div", {
					className: "status error",
					children: O
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "actions",
					children: [
						/* @__PURE__ */ (0, p.jsx)("button", {
							className: "primary",
							type: "submit",
							disabled: w || !c.trim() || !u.size || j && !o,
							children: t ? "Save" : "Add room"
						}),
						/* @__PURE__ */ (0, p.jsx)("button", {
							type: "button",
							className: "ghost",
							onClick: n,
							disabled: w,
							children: "Cancel"
						}),
						/* @__PURE__ */ (0, p.jsx)("span", { className: "spacer" }),
						t && (E ? /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
							/* @__PURE__ */ (0, p.jsxs)("span", {
								className: "muted small",
								children: [
									"Delete ",
									t.name,
									"? The valves aren't changed."
								]
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								type: "button",
								className: "danger",
								disabled: w,
								onClick: () => ce({
									type: "hive_local/rooms/delete",
									room_id: t.id
								}),
								children: "Delete"
							}),
							/* @__PURE__ */ (0, p.jsx)("button", {
								type: "button",
								className: "ghost",
								onClick: () => D(!1),
								children: "Keep"
							})
						] }) : /* @__PURE__ */ (0, p.jsxs)("button", {
							type: "button",
							className: "danger",
							onClick: () => D(!0),
							disabled: w,
							children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "delete-outline" }), " Delete room"]
						}))
					]
				})
			]
		})]
	});
}
// src/RoomSetup.tsx
function kt(e) {
	let t = e.toLowerCase();
	return /lounge|living|sitting|family|snug/.test(t) ? "sofa-outline" : /bed|nursery|guest/.test(t) ? "bed-outline" : /kitchen|dining/.test(t) ? "silverware-fork-knife" : /landing|hall|stair/.test(t) ? "stairs" : /study|office/.test(t) ? "desk" : /bath|shower|en-?suite|wc|toilet/.test(t) ? "shower" : "home-thermometer-outline";
}
function At({ getHass: e, onDone: t }) {
	let [n, r] = (0, d.useState)(null), [i, a] = (0, d.useState)(/* @__PURE__ */ new Map()), [o, s] = (0, d.useState)(/* @__PURE__ */ new Set()), [c, l] = (0, d.useState)({}), [u, f] = (0, d.useState)(!1), [h, g] = (0, d.useState)("");
	(0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/rooms/suggest" }).then((e) => {
			r(e), s(new Set(e.rooms.map((e, t) => t)));
		}).catch((e) => g(S(e))), e().callWS({ type: "hive_local/rooms/candidates" }).then((e) => a(new Map([...e.valves, ...e.sensors].map((e) => [e.entity_id, e.name])))).catch(() => {});
	}, [e]);
	let _ = (n?.receivers.length ?? 0) > 1, v = (n?.rooms ?? []).map((e, t) => [e, t]).filter(([, e]) => o.has(e)), y = v.length > 0 && (!_ || v.every(([, e]) => c[e])), b = (n?.rooms ?? []).reduce((e, t) => e + t.valves.length, 0), x = async () => {
		f(!0), g("");
		try {
			for (let [t, n] of v) await e().callWS({
				type: "hive_local/rooms/save",
				name: t.name,
				valves: t.valves,
				sensors: t.sensors,
				receiver: c[n] ?? null
			});
			t();
		} catch (e) {
			g(S(e)), f(!1);
		}
	}, C = (e) => s((t) => {
		let n = new Set(t);
		return n.has(e) ? n.delete(e) : n.add(e), n;
	});
	return /* @__PURE__ */ (0, p.jsxs)(Et, {
		dialog: !0,
		label: "Set up your rooms",
		onClose: t,
		children: [
			/* @__PURE__ */ (0, p.jsx)("h2", { children: "Set up your rooms" }),
			!n && !h && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted setup-intro",
				children: "Looking for your valves…"
			}),
			n && !n.rooms.length && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted setup-intro",
				children: "Every radiator valve with an area is already in a room. Give the others an area in Home Assistant, or add rooms by hand."
			}),
			n && n.rooms.length > 0 && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("p", {
				className: "muted setup-intro",
				children: [
					"Found ",
					b,
					" radiator valve",
					b === 1 ? "" : "s",
					" in ",
					n.rooms.length,
					" area",
					n.rooms.length === 1 ? "" : "s",
					". Pick the rooms to create. You can rename or change any of them later."
				]
			}), /* @__PURE__ */ (0, p.jsx)("div", {
				className: "setup-list",
				children: n.rooms.map((e, t) => {
					let r = o.has(t), a = e.valves.map((e) => i.get(e) ?? e).join(", "), s = e.sensors.map((e) => i.get(e) ?? e), u = s.length > 1 ? `Temperature: average of ${s.slice(0, -1).join(", ")} and ${s[s.length - 1]}` : s.length ? `Temperature: ${s[0]}` : e.valves.length === 1 ? "Temperature: from the valve" : "Temperature: average of the valves";
					return /* @__PURE__ */ (0, p.jsxs)("div", {
						className: `setup-room ${r ? "on" : ""}`,
						children: [/* @__PURE__ */ (0, p.jsxs)("button", {
							type: "button",
							role: "checkbox",
							"aria-checked": r,
							className: "setup-room-main",
							onClick: () => C(t),
							children: [
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: `valve-check ${r ? "on" : ""}`,
									"aria-hidden": "true",
									children: r && /* @__PURE__ */ (0, p.jsx)(m, { name: "check" })
								}),
								/* @__PURE__ */ (0, p.jsxs)("span", {
									className: "setup-room-text",
									children: [
										/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }),
										/* @__PURE__ */ (0, p.jsx)("span", {
											className: "muted small",
											children: a
										}),
										/* @__PURE__ */ (0, p.jsx)("span", {
											className: "muted small",
											children: u
										})
									]
								}),
								/* @__PURE__ */ (0, p.jsx)("span", {
									className: "device-icon",
									children: /* @__PURE__ */ (0, p.jsx)(m, { name: kt(e.name) })
								})
							]
						}), _ && r && /* @__PURE__ */ (0, p.jsxs)("select", {
							"aria-label": `Which receiver heats ${e.name}`,
							value: c[t] ?? "",
							onChange: (e) => l((n) => ({
								...n,
								[t]: e.target.value
							})),
							children: [/* @__PURE__ */ (0, p.jsx)("option", {
								value: "",
								disabled: !0,
								children: "Heated by…"
							}), n.receivers.map((e) => /* @__PURE__ */ (0, p.jsx)("option", {
								value: e.entry_id,
								children: e.name
							}, e.entry_id))]
						})]
					}, e.name);
				})
			})] }),
			h && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: h
			}),
			n && n.rooms.length > 0 && /* @__PURE__ */ (0, p.jsx)("button", {
				className: "sheet-go",
				style: { "--hl-accent": "var(--hl-brand)" },
				disabled: u || !y,
				onClick: x,
				children: u ? "Creating…" : `Create ${v.length} room${v.length === 1 ? "" : "s"}`
			}),
			/* @__PURE__ */ (0, p.jsx)("button", {
				className: "ghost sheet-cancel",
				onClick: t,
				disabled: u,
				children: n?.rooms.length ? "I'll set them up myself" : "Close"
			})
		]
	});
}
// src/Settings.tsx
function jt({ getHass: e, devices: t, status: n, onSetup: r }) {
	let [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(""), [c, l] = (0, d.useState)(null), u = (0, d.useRef)(null), f = (0, d.useRef)(!0);
	(0, d.useEffect)(() => {
		f.current ? f.current = !1 : u.current?.scrollIntoView({ block: "start" });
	}, [c]);
	let [h, g] = (0, d.useState)(null), [_, v] = (0, d.useState)([]), [y, b] = (0, d.useState)(0), x = Ft(e);
	(0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/settings" }).then(a).catch((e) => s(S(e)));
	}, [e]), (0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/rooms/suggest" }).then((e) => b(e.rooms.length)).catch(() => {});
	}, [e, h]), (0, d.useEffect)(() => {
		let t = e().connection.subscribeMessage((e) => {
			g(e.rooms), v(e.receivers);
		}, { type: "hive_local/rooms/subscribe" });
		return () => {
			t.then((e) => e()).catch(() => {});
		};
	}, [e]);
	let C = (t) => {
		a((e) => e && {
			...e,
			...t
		}), e().callWS({
			type: "hive_local/settings/set",
			...t
		}).then((e) => {
			a(e), s("");
		}).catch((e) => s(S(e)));
	}, w = (e) => C({ outdoor_entity: e || null }), T = () => l(null), E = c?.startsWith("receiver:") ? t.find((e) => e.entry_id === c.slice(9)) : void 0, D = h == null ? "Group your radiator valves into rooms" : [h.length ? Pt(h.length, "room") : "No rooms yet", y > 0 ? `${Pt(y, "area")} to add` : null].filter(Boolean).join(" · "), O = (e) => {
		let t = n[e.entry_id]?.heat, r = n[e.entry_id]?.water, i = [
			t ? `Heating boost ${Ht(t.boost_minutes)} at ${t.boost_temperature.toFixed(1)}°` : null,
			!t && r ? `Hot water boost ${Ht(r.boost_minutes)}` : null,
			t?.demand ? `rooms call for heat ${t.demand.enabled ? "on" : "off"}` : null
		].filter(Boolean);
		return i.length ? i.join(" · ") : "Boost defaults and frost protection";
	}, k = i?.outdoor_candidates.find((e) => e.entity_id === i.outdoor_entity), ee = i ? i.outdoor_entity ? k ? `${k.name}${k.area ? ` · ${k.area}` : ""}` : i.outdoor_entity : "None chosen" : "Shown in the heating history", A = i?.output_kw != null && i.price != null ? `${Ze(i.output_kw * i.price, i.currency)} / h while heating, estimated` : "Boiler output and gas price, not set up yet", te = x.data?.pending ? `${Pt(x.data.pending, "duplicate entity", "duplicate entities")} to tidy up` : x.data && (x.data.receiver.length || x.data.valves.length) ? "Duplicate entities tidied up" : "The duplicates ZHA and Zigbee2MQTT make";
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "settings",
		ref: u,
		children: [
			o && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: o
			}),
			c == null && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-head",
				children: [/* @__PURE__ */ (0, p.jsx)("h2", {
					className: "history-title",
					children: "Settings"
				}), /* @__PURE__ */ (0, p.jsx)("p", {
					className: "muted",
					children: "Rooms, boost defaults, and the figures behind the heating history. Changes save as you make them."
				})]
			}), /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-group",
				children: [
					/* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "home-thermometer-outline",
						title: "Rooms",
						summary: D,
						onClick: () => l("rooms")
					}),
					t.map((e) => /* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "thermostat",
						title: t.length > 1 ? e.name : "Receiver",
						summary: O(e),
						onClick: () => l(`receiver:${e.entry_id}`)
					}, e.entry_id)),
					/* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "weather-partly-cloudy",
						title: "Outside temperature",
						summary: ee,
						onClick: () => l("outside")
					}),
					/* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "cash",
						title: "Heating cost",
						summary: A,
						onClick: () => l("cost")
					}),
					/* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "broom",
						title: "Entities",
						summary: te,
						onClick: () => l("entities")
					}),
					r && /* @__PURE__ */ (0, p.jsx)(Mt, {
						icon: "map-marker-path",
						title: "Setup",
						summary: "Run the setup walkthrough again",
						onClick: () => l("setup")
					})
				]
			})] }),
			c === "rooms" && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: "Rooms",
				help: "Group your radiator valves into rooms. Each room then has a card on the Overview.",
				onBack: T,
				children: /* @__PURE__ */ (0, p.jsx)(Vt, {
					getHass: e,
					rooms: h,
					receivers: _,
					suggested: y
				})
			}),
			E && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: t.length > 1 ? E.name : "Receiver",
				help: "What Boost does by default, and whether rooms can call this receiver for heat.",
				onBack: T,
				children: /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-group",
					children: [E.channels.map((t) => /* @__PURE__ */ (0, p.jsx)(Wt, {
						getHass: e,
						device: E,
						channel: t,
						info: n[E.entry_id]?.[t]
					}, t)), n[E.entry_id]?.heat?.demand && /* @__PURE__ */ (0, p.jsx)(Kt, {
						getHass: e,
						device: E,
						info: n[E.entry_id].heat.demand
					})]
				})
			}),
			c === "outside" && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: "Outside temperature",
				help: "Shown in the heating history, next to the boiler's time on.",
				onBack: T,
				children: /* @__PURE__ */ (0, p.jsx)(I, {
					value: i?.outdoor_entity ?? null,
					candidates: i?.outdoor_candidates ?? null,
					onChange: w,
					hint: i?.outdoor_entity ? "Used for the Outside column in Stats." : "None chosen: Stats won't show the outside temperature."
				})
			}),
			c === "cost" && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: "Heating cost",
				help: "An estimated cost in the heating history: the boiler's time on × its average output while on × the gas price. A modern boiler turns its flame down, so it averages well below its rating: a gas meter gives the real figure.",
				onBack: T,
				children: i ? /* @__PURE__ */ (0, p.jsx)(zt, {
					data: i,
					save: C
				}) : /* @__PURE__ */ (0, p.jsx)("p", {
					className: "muted",
					children: "Loading…"
				})
			}),
			c === "entities" && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: "Entities",
				help: "Hive Local's own entities replace the duplicates ZHA and Zigbee2MQTT make.",
				onBack: T,
				children: /* @__PURE__ */ (0, p.jsx)(It, {
					tidy: x,
					empty: "Nothing to tidy up: no duplicates found."
				})
			}),
			c === "setup" && r && /* @__PURE__ */ (0, p.jsx)(Nt, {
				title: "Setup",
				help: "The first-run walkthrough, again.",
				onBack: T,
				children: /* @__PURE__ */ (0, p.jsx)("div", {
					className: "settings-group",
					children: /* @__PURE__ */ (0, p.jsxs)("button", {
						className: "settings-row link",
						onClick: r,
						children: [
							/* @__PURE__ */ (0, p.jsx)("span", {
								className: "device-icon",
								children: /* @__PURE__ */ (0, p.jsx)(m, { name: "map-marker-path" })
							}),
							/* @__PURE__ */ (0, p.jsxs)("div", {
								className: "settings-text",
								children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Run setup again" }), /* @__PURE__ */ (0, p.jsx)("span", {
									className: "muted small",
									children: "Rooms, rooms calling for heat, duplicate entities and the outside temperature, one step at a time."
								})]
							}),
							/* @__PURE__ */ (0, p.jsx)(m, {
								name: "chevron-right",
								className: "settings-chevron"
							})
						]
					})
				})
			})
		]
	});
}
function Mt({ icon: e, title: t, summary: n, onClick: r }) {
	return /* @__PURE__ */ (0, p.jsxs)("button", {
		className: "settings-row link",
		onClick: r,
		children: [
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "device-icon",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: e })
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-text",
				children: [/* @__PURE__ */ (0, p.jsx)("span", { children: t }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: n
				})]
			}),
			/* @__PURE__ */ (0, p.jsx)(m, {
				name: "chevron-right",
				className: "settings-chevron"
			})
		]
	});
}
function Nt({ title: e, help: t, onBack: n, children: r }) {
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "settings-subpage",
		children: [/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "page-head",
			children: [/* @__PURE__ */ (0, p.jsx)("button", {
				className: "round ghost",
				onClick: n,
				"aria-label": "Back to Settings",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-left" })
			}), /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "page-title",
				children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: e }), t && /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small settings-help",
					children: t
				})]
			})]
		}), r]
	});
}
var Pt = (e, t, n = `${t}s`) => `${e} ${e === 1 ? t : n}`;
function Ft(e) {
	let [t, n] = (0, d.useState)(null), [r, i] = (0, d.useState)(!1), [a, o] = (0, d.useState)(""), s = (t) => {
		i(!0), e().callWS({ type: t }).then((e) => {
			n(e), o("");
		}).catch((e) => o(S(e))).finally(() => i(!1));
	};
	return (0, d.useEffect)(() => s("hive_local/tidy"), [e]), {
		data: t,
		busy: r,
		error: a,
		run: s
	};
}
function It({ tidy: { data: e, busy: t, error: n, run: r }, empty: i }) {
	if (!e || !e.receiver.length && !e.valves.length) return i && e ? /* @__PURE__ */ (0, p.jsx)("p", {
		className: "muted",
		children: i
	}) : null;
	let a = [e.receiver.length ? `${Pt(e.receiver.length, "receiver thermostat")} from ZHA or Zigbee2MQTT ${e.receiver.length === 1 ? "is" : "are"} disabled` : null, e.valves.length ? `${Pt(e.valves.length, "room valve")} ${e.valves.length === 1 ? "is" : "are"} hidden` : null].filter(Boolean), o = e.pending ? "Hive Local's heating and room entities replace them. Valves are only hidden: rooms still use them." : `Done: ${a.join(", and ")}. Switch any back in their entity settings, or Undo.`;
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [n && /* @__PURE__ */ (0, p.jsx)("div", {
		className: "status error",
		children: n
	}), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "settings-group",
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-row",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "broom" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.pending ? "Tidy up duplicate entities" : "Duplicate entities tidied up" }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: o
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-controls",
					children: [e.undoable > 0 && /* @__PURE__ */ (0, p.jsx)("button", {
						className: "ghost",
						disabled: t,
						onClick: () => r("hive_local/tidy/undo"),
						children: "Undo"
					}), e.pending > 0 && /* @__PURE__ */ (0, p.jsxs)("button", {
						className: "device-action tidy-action",
						disabled: t,
						onClick: () => r("hive_local/tidy/apply"),
						children: ["Tidy up ", e.pending]
					})]
				})
			]
		})
	})] });
}
function Lt({ getHass: e, empty: t }) {
	let n = Ft(e);
	return /* @__PURE__ */ (0, p.jsx)(It, {
		tidy: n,
		empty: t
	});
}
var Rt = [
	6,
	9,
	12,
	15,
	18,
	20,
	24,
	25,
	28,
	30,
	32,
	35,
	40,
	45,
	50
];
function zt({ data: e, save: t }) {
	let [n, r] = (0, d.useState)(null), i = (0, d.useRef)(null), a = (0, d.useRef)(void 0), o = e.boiler_kw, s = (e) => {
		if (o == null) return t({ boiler_kw: 24 });
		t({ boiler_kw: (e > 0 ? Rt.find((e) => e > o) : [...Rt].reverse().find((e) => e < o)) ?? o });
	}, c = Bt[e.currency], l = n ?? e.fixed_price, u = (n, o = 0) => {
		let s = i.current ?? e.fixed_price ?? .06, c = o > 15 ? .001 : 1e-4, l = Math.max(0, Math.round((n > 0 ? Math.floor(s / c + 1e-6) + 1 : Math.ceil(s / c - 1e-6) - 1) * c * 1e4) / 1e4);
		i.current = l, r(l), window.clearTimeout(a.current), a.current = window.setTimeout(() => {
			t({
				price_source: "fixed",
				fixed_price: l
			}), i.current = null, r(null);
		}, 800);
	}, f = (n) => t(n === "fixed" && e.fixed_price == null ? {
		price_source: n,
		fixed_price: e.price ?? .06
	} : { price_source: n || null }), h = e.fit, g = e.gas_meter ? h ? `Learned ${h.kw.toFixed(1)} kW while heating from ${h.days} days${h.baseline >= .5 ? ` (plus ${h.baseline.toFixed(0)} kWh a day for hot water and cooking)` : ""}.` : e.learned_at ? "Not enough yet: it needs at least 4 days of readings with the heating on. Checked every 6 hours." : "Learning from the last 14 days…" : "Learns the boiler's real average output from your gas use. Hot water and cooking on the same meter are allowed for.", _ = e.price_source === "fixed" ? "Your unit rate, below." : e.price_source === "energy" && e.energy_price == null ? "The Energy dashboard has no gas price (or it can't be read)." : e.price_source && e.price_source !== "fixed" && e.price == null ? "That entity has no price right now." : ((t) => t == null ? null : `${Qe(t, e.currency)} per kWh`)(e.price) ?? "Pick where the price comes from.";
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "settings-group",
		children: [
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-summary",
				children: [
					/* @__PURE__ */ (0, p.jsxs)("div", { children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "Average output"
						}),
						/* @__PURE__ */ (0, p.jsx)("b", { children: e.output_kw == null ? "Not set" : `${e.output_kw.toFixed(1)} kW` }),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: e.output_basis === "meter" ? "learned from the gas meter" : e.output_basis === "rated" ? "from the boiler rating" : "add a meter or a rating"
						})
					] }),
					/* @__PURE__ */ (0, p.jsxs)("div", { children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "Gas price"
						}),
						/* @__PURE__ */ (0, p.jsx)("b", { children: e.price == null ? "Not set" : Qe(e.price, e.currency) }),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: e.price == null ? "pick a source below" : "per kWh"
						})
					] }),
					/* @__PURE__ */ (0, p.jsxs)("div", { children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "While heating"
						}),
						/* @__PURE__ */ (0, p.jsx)("b", { children: e.output_kw != null && e.price != null ? `${Ze(e.output_kw * e.price, e.currency)} / h` : "–" }),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "estimated, at today's price"
						})
					] })
				]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-row",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "meter-gas-outline" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Gas meter" }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: g
						})]
					}),
					/* @__PURE__ */ (0, p.jsxs)("select", {
						"aria-label": "Gas meter",
						value: e.gas_meter ?? "",
						onChange: (e) => t({ gas_meter: e.target.value || null }),
						children: [/* @__PURE__ */ (0, p.jsx)("option", {
							value: "",
							children: "None"
						}), e.gas_meter_candidates.map((e) => /* @__PURE__ */ (0, p.jsxs)("option", {
							value: e.entity_id,
							children: [e.name, e.area ? ` · ${e.area}` : ""]
						}, e.entity_id))]
					})
				]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-row",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "fire" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Boiler rating" }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: e.output_basis === "meter" ? "Not needed while the gas meter gives the output." : `Its heating output in kW, from the manual or label (often 24–35 kW for a combi). Counted at ${Math.round(e.modulation * 100)}% without a gas meter.`
						})]
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-controls",
						children: [/* @__PURE__ */ (0, p.jsx)(qt, {
							value: o == null ? "Not set" : `${o.toLocaleString()} kW`,
							onLower: () => s(-1),
							onRaise: () => s(1)
						}), o != null && /* @__PURE__ */ (0, p.jsx)("button", {
							className: "ghost small",
							onClick: () => t({ boiler_kw: null }),
							children: "Clear"
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-row",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "cash" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Gas price" }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: _
						})]
					}),
					/* @__PURE__ */ (0, p.jsx)("div", {
						className: "settings-controls",
						children: /* @__PURE__ */ (0, p.jsxs)("select", {
							"aria-label": "Gas price",
							value: e.price_source ?? "",
							onChange: (e) => f(e.target.value),
							children: [
								/* @__PURE__ */ (0, p.jsx)("option", {
									value: "",
									children: "None"
								}),
								/* @__PURE__ */ (0, p.jsx)("option", {
									value: "energy",
									children: "Energy dashboard"
								}),
								/* @__PURE__ */ (0, p.jsx)("option", {
									value: "fixed",
									children: "Unit rate"
								}),
								e.price_candidates.map((e) => /* @__PURE__ */ (0, p.jsxs)("option", {
									value: e.entity_id,
									children: [
										e.name,
										" (",
										e.unit,
										")"
									]
								}, e.entity_id))
							]
						})
					})
				]
			}),
			e.price_source === "fixed" && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-row",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "tag-outline" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Unit rate" }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "From your bill or tariff: the gas price per kWh, without the standing charge."
						})]
					}),
					/* @__PURE__ */ (0, p.jsx)("div", {
						className: "settings-controls",
						children: /* @__PURE__ */ (0, p.jsx)(qt, {
							value: l == null ? "–" : c ? `${(l * 100).toFixed(2)}${c}` : Qe(l, e.currency),
							onLower: (e) => u(-1, e),
							onRaise: (e) => u(1, e),
							hold: !0
						})
					})
				]
			})
		]
	});
}
var Bt = {
	GBP: "p",
	EUR: "c",
	USD: "¢",
	CAD: "¢",
	AUD: "c",
	NZD: "c",
	IEP: "p"
};
function Vt({ getHass: e, rooms: t, receivers: n, suggested: r }) {
	let [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(!1), c = n.length > 1;
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-group",
			children: [
				(t ?? []).map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "settings-row link",
					onClick: () => a(e.id),
					children: [
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: "device-icon",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "home-thermometer-outline" })
						}),
						/* @__PURE__ */ (0, p.jsxs)("div", {
							className: "settings-text",
							children: [/* @__PURE__ */ (0, p.jsx)("span", { children: e.name }), /* @__PURE__ */ (0, p.jsx)("span", {
								className: "muted small",
								children: [
									`${e.valves.length} valve${e.valves.length === 1 ? "" : "s"}`,
									ie(e),
									c ? `heated by ${e.receiver_name}` : null
								].filter(Boolean).join(" · ")
							})]
						}),
						/* @__PURE__ */ (0, p.jsx)(m, {
							name: "chevron-right",
							className: "settings-chevron"
						})
					]
				}, e.id)),
				r > 0 && /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "settings-row link add",
					onClick: () => s(!0),
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "auto-fix" })
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: t?.length ? "Add rooms from your areas" : "Set up rooms from your areas" }), /* @__PURE__ */ (0, p.jsxs)("span", {
							className: "muted small",
							children: [
								r,
								" area",
								r === 1 ? " has" : "s have",
								" valves that aren't in a room yet"
							]
						})]
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("button", {
					className: "settings-row link add",
					onClick: () => a("new"),
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
					}), /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Add a room" }), /* @__PURE__ */ (0, p.jsx)("span", {
							className: "muted small",
							children: "Pick its valves, and a room sensor if you have one."
						})]
					})]
				})
			]
		}),
		o && /* @__PURE__ */ (0, p.jsx)(At, {
			getHass: e,
			onDone: () => s(!1)
		}),
		i && /* @__PURE__ */ (0, p.jsx)(Dt, {
			getHass: e,
			room: i === "new" ? void 0 : t?.find((e) => e.id === i),
			onDone: () => a(null)
		})
	] });
}
var Ht = (e) => e < 60 ? `${e} min` : e % 60 ? `${Math.floor(e / 60)} h ${e % 60} min` : `${e / 60} h`, Ut = [
	15,
	30,
	45,
	60,
	90,
	120,
	180,
	240,
	360
];
function Wt({ getHass: e, device: t, channel: n, info: r }) {
	let [i, a] = (0, d.useState)(null), o = (0, d.useRef)(void 0), s = i ?? r;
	if (!s) return null;
	let c = (r, i) => {
		let c = {
			...s,
			[r]: i
		};
		a(c), window.clearTimeout(o.current), o.current = window.setTimeout(() => {
			e().callWS({
				type: "hive_local/defaults",
				entry_id: t.entry_id,
				channel: n,
				[r]: i
			}).finally(() => a(null));
		}, 800);
	}, l = (e) => {
		let t = Ut.findIndex((e) => e >= s.boost_minutes), n = t < 0 ? Ut.length - 1 : t;
		return Ut[Math.min(Ut.length - 1, Math.max(0, n + e))];
	}, u = n === "water";
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsxs)("div", {
		className: "settings-row",
		children: [
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "device-icon",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: u ? "water-boiler" : "radiator" })
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-text",
				children: [/* @__PURE__ */ (0, p.jsx)("span", { children: u ? "Hot water boost" : "Heating boost" }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: "What Boost does unless you choose otherwise."
				})]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-controls",
				children: [/* @__PURE__ */ (0, p.jsx)(qt, {
					label: "How long",
					value: Ht(s.boost_minutes),
					onLower: () => c("boost_minutes", l(-1)),
					onRaise: () => c("boost_minutes", l(1))
				}), !u && /* @__PURE__ */ (0, p.jsx)(qt, {
					label: "Temperature",
					value: `${s.boost_temperature.toFixed(1)}°`,
					onLower: () => c("boost_temperature", Math.max(5, s.boost_temperature - .5)),
					onRaise: () => c("boost_temperature", Math.min(32, s.boost_temperature + .5))
				})]
			})
		]
	}), !u && /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "settings-row",
		children: [
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "device-icon",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: "snowflake" })
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-text",
				children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Frost protection" }), /* @__PURE__ */ (0, p.jsx)("span", {
					className: "muted small",
					children: "The target shown while the schedule has the heating off. Only for display: the receiver isn't changed."
				})]
			}),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "settings-controls",
				children: /* @__PURE__ */ (0, p.jsx)(qt, {
					value: `${s.frost_temperature.toFixed(1)}°`,
					onLower: () => c("frost_temperature", Math.max(5, s.frost_temperature - .5)),
					onRaise: () => c("frost_temperature", Math.min(16, s.frost_temperature + .5))
				})
			})
		]
	})] });
}
var Gt = {
	warm: "On. The rooms are warm.",
	no_rooms: "On, but no room has recent valve readings.",
	stopped: "Stopped for now: it starts again once the rooms are warm.",
	mode: "On. It only acts while the heating is on Schedule (or Manual, if allowed below).",
	schedule_off: "On. The schedule has the heating off now.",
	heating: "On. The receiver is already heating.",
	holiday: "On, but not while you're away.",
	preheat: "On. Pre-heating comes first.",
	waiting: "On. The boiler rests a few minutes between requests."
};
function Kt({ getHass: e, device: t, info: n }) {
	let { busy: r, result: i, send: a } = C(e, t.entry_id, "heat"), o = n.enabled ? n.active ? `On. Heating for ${O(n.rooms)} now.` : Gt[n.reason ?? ""] ?? "On." : "When a room this receiver heats is cold, or one of its valves is heating, the heating comes on for it. Each request lasts 30 min at a time, so it stops by itself if Home Assistant does.", s = (e, t, n) => /* @__PURE__ */ (0, p.jsx)("div", {
		className: "segmented",
		role: "radiogroup",
		"aria-label": n,
		children: [!0, !1].map((i) => /* @__PURE__ */ (0, p.jsx)("button", {
			role: "radio",
			"aria-checked": e === i,
			className: e === i ? "on" : "",
			disabled: r,
			onClick: () => a({
				type: "hive_local/demand",
				[t]: i
			}, i ? `${n}: on` : `${n}: off`),
			children: i ? "On" : "Off"
		}, String(i)))
	});
	return /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		/* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-row",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "home-thermometer-outline" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Rooms call for heat" }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: o
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)("div", {
					className: "settings-controls",
					children: s(n.enabled, "enabled", "Rooms call for heat")
				})
			]
		}),
		n.enabled && /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-row",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "calendar-remove-outline" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Outside the schedule" }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: "Rooms can heat while the schedule has the heating off. Never while the heating is Off."
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)("div", {
					className: "settings-controls",
					children: s(n.outside_schedule, "outside_schedule", "Outside the schedule")
				})
			]
		}),
		n.enabled && /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-row",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "hand-back-right-outline" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "When on Manual" }), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: "Rooms can heat while the heating is on Manual, and it goes back to Manual after. Never while the heating is Off."
					})]
				}),
				/* @__PURE__ */ (0, p.jsx)("div", {
					className: "settings-controls",
					children: s(n.from_manual, "from_manual", "When on Manual")
				})
			]
		}),
		i?.kind === "error" && /* @__PURE__ */ (0, p.jsx)("div", {
			className: "status error",
			children: i.text
		})
	] });
}
function qt({ label: e, value: t, onLower: n, onRaise: r, hold: i }) {
	let a = Jt(n, i), o = Jt(r, i);
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "adjust",
		children: [e && /* @__PURE__ */ (0, p.jsx)("span", {
			className: "muted small",
			children: e
		}), /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "stepper",
			children: [
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "round",
					...a,
					"aria-label": `Lower ${e ?? ""}`.trim(),
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "minus" })
				}),
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "stepper-value",
					children: t
				}),
				/* @__PURE__ */ (0, p.jsx)("button", {
					className: "round",
					...o,
					"aria-label": `Raise ${e ?? ""}`.trim(),
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
				})
			]
		})]
	});
}
function Jt(e, t) {
	let n = (0, d.useRef)(e);
	n.current = e;
	let r = (0, d.useRef)(void 0), i = () => window.clearTimeout(r.current);
	return (0, d.useEffect)(() => i, []), t ? {
		onPointerDown: (e) => {
			if (e.button !== 0) return;
			n.current(0);
			let t = 400, i = 0, a = () => {
				i += 1, n.current(i), t = i < 5 ? 150 : i < 20 ? 70 : 30, r.current = window.setTimeout(a, t);
			};
			r.current = window.setTimeout(a, t);
		},
		onPointerUp: i,
		onPointerLeave: i,
		onPointerCancel: i,
		onContextMenu: (e) => e.preventDefault(),
		onClick: (t) => {
			t.detail === 0 && e(0);
		}
	} : { onClick: () => e(0) };
}
function I({ value: e, candidates: t, onChange: n, hint: r }) {
	return /* @__PURE__ */ (0, p.jsx)("div", {
		className: "settings-group",
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "settings-row",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", {
					className: "device-icon",
					children: /* @__PURE__ */ (0, p.jsx)(m, { name: "weather-partly-cloudy" })
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "settings-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", { children: "Weather or outdoor sensor" }), r && /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: r
					})]
				}),
				/* @__PURE__ */ (0, p.jsxs)("select", {
					"aria-label": "Outside temperature",
					value: e ?? "",
					onChange: (e) => n(e.target.value),
					disabled: !t,
					children: [/* @__PURE__ */ (0, p.jsx)("option", {
						value: "",
						children: "None"
					}), (t ?? []).map((e) => /* @__PURE__ */ (0, p.jsxs)("option", {
						value: e.entity_id,
						children: [e.name, e.area ? ` · ${e.area}` : ""]
					}, e.entity_id))]
				})
			]
		})
	});
}
// src/Onboarding.tsx
var Yt = {
	rooms: "Your rooms",
	demand: "Rooms call for heat",
	tidy: "Tidy up duplicate entities",
	outside: "Outside temperature",
	done: "You're all set"
};
function Xt({ getHass: e, devices: t, status: n, onDone: r }) {
	let i = t.filter((e) => e.channels.includes("heat")), a = [
		"rooms",
		...i.length ? ["demand"] : [],
		"tidy",
		"outside",
		"done"
	], [o, s] = (0, d.useState)(0), c = a[o], l = o === a.length - 1;
	return A(r), /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => e.stopPropagation(),
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet room-sheet onboarding",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": "Set up Hive Local",
			children: [
				/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }),
				/* @__PURE__ */ (0, p.jsx)("div", {
					className: "onboarding-dots",
					"aria-hidden": "true",
					children: a.map((e, t) => /* @__PURE__ */ (0, p.jsx)("i", { className: t === o ? "on" : t < o ? "past" : "" }, e))
				}),
				/* @__PURE__ */ (0, p.jsx)("h2", { children: Yt[c] }),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "onboarding-body",
					children: [
						c === "rooms" && /* @__PURE__ */ (0, p.jsx)(Zt, { getHass: e }),
						c === "demand" && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsx)("p", {
							className: "muted",
							children: "Lets a cold room bring the heating on even when the receiver's own thermostat is warm enough. Off unless you turn it on."
						}), /* @__PURE__ */ (0, p.jsx)("div", {
							className: "settings-group",
							children: i.map((t) => n[t.entry_id]?.heat?.demand ? /* @__PURE__ */ (0, p.jsx)(Kt, {
								getHass: e,
								device: t,
								info: n[t.entry_id].heat.demand
							}, t.entry_id) : null)
						})] }),
						c === "tidy" && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [/* @__PURE__ */ (0, p.jsx)("p", {
							className: "muted",
							children: "ZHA or Zigbee2MQTT makes its own thermostat for the receiver and for each valve."
						}), /* @__PURE__ */ (0, p.jsx)(Lt, {
							getHass: e,
							empty: "Nothing to tidy up: no duplicates found."
						})] }),
						c === "outside" && /* @__PURE__ */ (0, p.jsx)(Qt, { getHass: e }),
						c === "done" && /* @__PURE__ */ (0, p.jsxs)("p", {
							className: "muted",
							children: [
								"Everything here is in ",
								/* @__PURE__ */ (0, p.jsx)("b", { children: "Settings" }),
								", along with boost defaults, frost protection and the gas price for cost estimates. Tap a room on the Overview to set its temperature, boost it or give its valves a schedule."
							]
						})
					]
				}),
				/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "onboarding-actions",
					children: [o > 0 && !l && /* @__PURE__ */ (0, p.jsx)("button", {
						className: "ghost",
						onClick: () => s(o - 1),
						children: "Back"
					}), /* @__PURE__ */ (0, p.jsx)("button", {
						className: "sheet-go",
						style: { "--hl-accent": "var(--hl-brand)" },
						onClick: () => l ? r() : s(o + 1),
						children: l ? "Go to the Overview" : "Next"
					})]
				}),
				!l && /* @__PURE__ */ (0, p.jsx)("button", {
					className: "ghost sheet-cancel",
					onClick: r,
					children: "Skip setup"
				})
			]
		})
	});
}
function Zt({ getHass: e }) {
	let [t, n] = (0, d.useState)(null), [r, i] = (0, d.useState)(0), [a, o] = (0, d.useState)(!1), [s, c] = (0, d.useState)(""), l = () => e().callWS({ type: "hive_local/rooms/suggest" }).then((e) => n(e.rooms.length)).catch((e) => c(S(e)));
	return (0, d.useEffect)(() => {
		l(), e().callWS({ type: "hive_local/rooms/valves" }).then((e) => i(new Set(e.valves.map((e) => e.room).filter(Boolean)).size)).catch(() => {});
	}, [e]), /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		/* @__PURE__ */ (0, p.jsx)("p", {
			className: "muted",
			children: "A room groups its radiator valves, so you can set, boost and schedule them together. Give a room a temperature sensor and its Hive valves heat to its reading instead of their own, taken beside the radiator."
		}),
		s && /* @__PURE__ */ (0, p.jsx)("div", {
			className: "status error",
			children: s
		}),
		/* @__PURE__ */ (0, p.jsx)("div", {
			className: "settings-group",
			children: /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "settings-row",
				children: [
					/* @__PURE__ */ (0, p.jsx)("span", {
						className: "device-icon",
						children: /* @__PURE__ */ (0, p.jsx)(m, { name: "home-thermometer-outline" })
					}),
					/* @__PURE__ */ (0, p.jsxs)("div", {
						className: "settings-text",
						children: [/* @__PURE__ */ (0, p.jsx)("span", { children: t == null ? "Looking for your valves…" : t ? `${t} ${t === 1 ? "area has" : "areas have"} valves that aren't in a room yet` : r ? "Every valve with an area is in a room" : "No radiator valves found" }), /* @__PURE__ */ (0, p.jsxs)("span", {
							className: "muted small",
							children: [r ? `${r} ${r === 1 ? "room" : "rooms"} so far. ` : "", t === 0 && !r ? "Pair them with ZHA or Zigbee2MQTT and give them an area; you can add rooms later in Settings." : "You can add or change rooms later in Settings."]
						})]
					}),
					!!t && /* @__PURE__ */ (0, p.jsx)("button", {
						className: "device-action tidy-action",
						onClick: () => o(!0),
						children: "Set up rooms"
					})
				]
			})
		}),
		a && /* @__PURE__ */ (0, p.jsx)(At, {
			getHass: e,
			onDone: () => {
				o(!1), l(), e().callWS({ type: "hive_local/rooms/valves" }).then((e) => i(new Set(e.valves.map((e) => e.room).filter(Boolean)).size)).catch(() => {});
			}
		})
	] });
}
function Qt({ getHass: e }) {
	let [t, n] = (0, d.useState)(null), [r, i] = (0, d.useState)("");
	return (0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/settings" }).then(n).catch((e) => i(S(e)));
	}, [e]), /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		/* @__PURE__ */ (0, p.jsx)("p", {
			className: "muted",
			children: "Shown in the heating history next to how long the boiler was on, so a cold week makes sense."
		}),
		r && /* @__PURE__ */ (0, p.jsx)("div", {
			className: "status error",
			children: r
		}),
		/* @__PURE__ */ (0, p.jsx)(I, {
			value: t?.outdoor_entity ?? null,
			candidates: t?.outdoor_candidates ?? null,
			onChange: (t) => {
				n((e) => e && {
					...e,
					outdoor_entity: t || null
				}), e().callWS({
					type: "hive_local/settings/set",
					outdoor_entity: t || null
				}).catch((e) => i(S(e)));
			}
		})
	] });
}
// src/Rooms.tsx
function $t({ valve: e, heating: t }) {
	let n = e.battery == null ? null : Number(e.battery), r = n != null && !Number.isNaN(n) && n <= 20;
	return /* @__PURE__ */ (0, p.jsxs)("li", {
		className: `valve ${e.available ? "" : "off"}`,
		children: [
			/* @__PURE__ */ (0, p.jsx)(m, {
				name: t ? "fire" : "radiator",
				className: t ? "valve-icon heating" : "valve-icon"
			}),
			/* @__PURE__ */ (0, p.jsx)("span", {
				className: "valve-name",
				children: e.name
			}),
			e.available ? /* @__PURE__ */ (0, p.jsxs)("span", {
				className: "valve-temps",
				children: [
					re(e.current_temperature),
					" ",
					/* @__PURE__ */ (0, p.jsxs)("span", {
						className: "muted",
						children: ["→ ", re(e.target)]
					})
				]
			}) : /* @__PURE__ */ (0, p.jsx)("span", {
				className: "chip",
				children: "Unavailable"
			}),
			n != null && !Number.isNaN(n) && /* @__PURE__ */ (0, p.jsxs)("span", {
				className: `battery ${r ? "low" : ""}`,
				title: r ? "Battery low" : "Battery",
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, { name: r ? "battery-alert-variant-outline" : "battery-outline" }),
					" ",
					Math.round(n),
					"%"
				]
			})
		]
	});
}
var en = [
	{
		id: "schedule",
		label: "Schedule"
	},
	{
		id: "manual",
		label: "Manual"
	},
	{
		id: "off",
		label: "Off"
	}
];
function tn({ getHass: e, room: t }) {
	let [n, r] = (0, d.useState)(!1), [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)(!1), [c, l] = (0, d.useState)(""), u = (0, d.useRef)(void 0);
	(0, d.useEffect)(() => () => window.clearTimeout(u.current), []);
	let f = t.mode ?? "manual", h = (e) => `Didn't take on ${t.valve_states.filter((t) => e.includes(t.entity_id)).map((e) => e.name).join(", ")}. It may be asleep: press its dial to wake it and try again.`, g = i ?? t.boost?.temperature ?? t.window_target ?? t.target ?? t.target_range?.[1] ?? 20, _ = f !== "off" || !!t.boost, v = (n) => {
		let r = Math.min(32, Math.max(5, n));
		a(r), l(""), window.clearTimeout(u.current), u.current = window.setTimeout(async () => {
			try {
				let n = await e().callWS({
					type: "hive_local/rooms/set_target",
					room_id: t.id,
					temperature: r
				});
				n.failed.length && l(h(n.failed));
			} catch (e) {
				l(S(e));
			} finally {
				a(null);
			}
		}, 1200);
	}, y = async (n) => {
		s(!0), l("");
		try {
			let r = await e().callWS(n === "back" ? {
				type: "hive_local/rooms/back_to_schedule",
				room_id: t.id
			} : {
				type: "hive_local/rooms/mode",
				room_id: t.id,
				mode: n
			});
			r.failed.length && l(h(r.failed));
		} catch (e) {
			l(S(e));
		} finally {
			s(!1);
		}
	}, b = oe(t), x = ae(t), C = le(t), w = t.boost ? "Keeps the boost's time left" : t.window_target != null && f !== "off" ? "What the valves go back to when the window's closed" : f === "off" ? "Turn the room on to set a target" : f === "schedule" ? "Until the valves' next scheduled change" : t.target_range && i == null ? `The valves are set to ${re(t.target_range[0])}–${re(t.target_range[1])}` : "Held until you change it";
	return /* @__PURE__ */ (0, p.jsxs)("section", {
		className: "card room-control",
		children: [
			C && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "room-sensor-note small warn",
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, { name: "window-open-variant" }),
					" ",
					C,
					"."
				]
			}),
			x && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: `room-sensor-note small ${x.warn ? "warn" : "muted"}`,
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, { name: "thermometer" }),
					" ",
					x.text,
					"."
				]
			}),
			b && /* @__PURE__ */ (0, p.jsxs)("div", {
				className: `room-sensor-note small ${b.warn ? "warn" : "muted"}`,
				children: [
					/* @__PURE__ */ (0, p.jsx)(m, { name: b.warn ? "thermometer-alert" : "thermometer-check" }),
					" ",
					b.text
				]
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "target-row",
				children: [/* @__PURE__ */ (0, p.jsxs)("div", {
					className: "target-text",
					children: [/* @__PURE__ */ (0, p.jsx)("span", {
						className: "target-label",
						children: t.boost ? "Boost to" : f === "off" ? "Off" : "Target"
					}), /* @__PURE__ */ (0, p.jsx)("span", {
						className: "muted small",
						children: w
					})]
				}), /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "target-control",
					children: [
						/* @__PURE__ */ (0, p.jsx)("button", {
							className: "round target-btn write",
							disabled: !_,
							onClick: () => v(g - .5),
							"aria-label": "Lower the target",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "minus" })
						}),
						/* @__PURE__ */ (0, p.jsx)("span", {
							className: `target-value ${i == null ? "" : "pending"}`,
							children: _ ? `${g.toFixed(1)}°` : "–"
						}),
						/* @__PURE__ */ (0, p.jsx)("button", {
							className: "round target-btn write",
							disabled: !_,
							onClick: () => v(g + .5),
							"aria-label": "Raise the target",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "plus" })
						})
					]
				})]
			}),
			!t.away && t.has_schedule && (t.boost || f !== "schedule") && /* @__PURE__ */ (0, p.jsx)(te, {
				text: t.boost ? "Boosting instead of the valves' schedule" : "The valves' schedule isn't being used",
				busy: o,
				onClick: () => y("back")
			}),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "segmented full write",
				role: "radiogroup",
				"aria-label": "Mode",
				children: en.map((e) => /* @__PURE__ */ (0, p.jsx)("button", {
					role: "radio",
					"aria-checked": f === e.id,
					className: f === e.id ? "on" : "",
					disabled: o,
					onClick: () => f !== e.id && y(e.id),
					children: e.label
				}, e.id))
			}),
			f === "schedule" && /* @__PURE__ */ (0, p.jsx)("p", {
				className: "muted small room-mode-note",
				children: "The valves follow the schedule kept on them (the Schedule tab)."
			}),
			t.away && /* @__PURE__ */ (0, p.jsxs)("p", {
				className: "muted small room-mode-note",
				children: [
					"Away: the valves hold frost protection, ",
					t.frost ?? 12,
					"°. The room goes back to how it was when you're back (choosing a mode here keeps that instead)."
				]
			}),
			f === "off" && !t.away && /* @__PURE__ */ (0, p.jsxs)("p", {
				className: "muted small room-mode-note",
				children: [
					"Off holds the valves at frost protection, ",
					t.frost ?? 12,
					"° (frost protection in Settings → Receiver). Their targets come back when you turn the room on."
				]
			}),
			c && /* @__PURE__ */ (0, p.jsx)("div", {
				className: "status error",
				children: c
			}),
			/* @__PURE__ */ (0, p.jsxs)("div", {
				className: "sheet-field",
				children: [/* @__PURE__ */ (0, p.jsx)("span", {
					className: "sheet-label",
					children: "Valves"
				}), /* @__PURE__ */ (0, p.jsx)("ul", {
					className: "valves",
					children: t.valve_states.map((e) => /* @__PURE__ */ (0, p.jsx)($t, {
						valve: e,
						heating: t.heating_valves.includes(e.entity_id)
					}, e.entity_id))
				})]
			}),
			/* @__PURE__ */ (0, p.jsx)("div", {
				className: "room-sheet-actions write",
				children: /* @__PURE__ */ (0, p.jsxs)("button", {
					className: "ghost",
					onClick: () => r(!0),
					children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "pencil-outline" }), " Edit room"]
				})
			}),
			n && /* @__PURE__ */ (0, p.jsx)(Ot, {
				getHass: e,
				room: t,
				onDone: () => r(!1),
				dialog: !0
			})
		]
	});
}
// src/RoomSchedule.tsx
var nn = {
	max_transitions: 6,
	heat_min: 5,
	heat_max: 32,
	boost_min_temp: 5,
	boost_max_minutes: 360,
	water_on: 22,
	water_off: 1
}, rn = (e) => e[0].toUpperCase() + e.slice(1, 3);
function an(e) {
	if (e == null) return "its clock isn't set";
	let t = Math.abs(e);
	return `its clock is ${t < 3600 ? `${Math.round(t / 60)} min` : t < 86400 ? `${Math.round(t / 360) / 10} hours` : t < 5184e3 ? `${Math.round(t / 86400)} days` : `${Math.round(t / 3155760) / 10} years`} ${e < 0 ? "behind" : "ahead"}`;
}
function on({ getHass: e, room: t, onClose: n, page: r }) {
	let [i, a] = (0, d.useState)([]), [o, s] = (0, d.useState)([]), [c, l] = (0, d.useState)(nn);
	A(n, !r);
	let u = (0, d.useMemo)(() => ({
		noun: "valves",
		embedded: !r,
		library: { room_id: t.id },
		statusLine: t.mode === "schedule" ? "Your schedule is running. It's kept on each valve, so it runs without Home Assistant; saving writes the changed days to every valve." : `Your schedule isn't being used: the room is ${t.mode === "off" ? "off" : "on Manual"}. Choose Schedule on the Control tab to use it.`,
		read: async () => {
			let n = await e().callWS({
				type: "hive_local/rooms/schedule/get",
				room_id: t.id
			});
			a(n.valves), s(n.differs), l({
				...nn,
				...n.limits
			});
			let r = n.valves.length && n.valves.every((e) => e.pushed_only) ? {
				...n,
				complete: !0,
				note: Object.keys(n.schedule).length ? `Zigbee2MQTT has no copy of the ${n.valves.length === 1 ? "valve's" : "valves'"} schedule, so this is the last one Hive Local knows${Object.keys(n.schedule).length < 7 ? ` (${Object.keys(n.schedule).length} of 7 days)` : ""}.` : `No schedule sent to the ${n.valves.length === 1 ? "valve" : "valves"} yet: add times and Save to send one.`
			} : n, i = n.limits.frost;
			if (i == null) return r;
			let o = 0, c = Object.fromEntries(Object.entries(n.schedule).map(([e, t]) => [e, (t ?? []).map((e) => e.setpoint <= nn.heat_min && e.setpoint !== i ? (o++, {
				...e,
				setpoint: i
			}) : e)]));
			return o ? {
				...r,
				edited: c,
				note: [r.note, `Off used to keep the valves at ${nn.heat_min}°; it's now frost protection, ${i}°. Save to write the change to the valves.`].filter(Boolean).join(" ")
			} : r;
		},
		write: async (n) => {
			let r = await e().callWS({
				type: "hive_local/rooms/schedule/set",
				room_id: t.id,
				schedule: n
			}), i = _.filter((e) => e in r.schedule).map(rn).join(", "), a = r.valves.filter((e) => e.clock?.set).map((e) => e.name), o = r.valves.filter((e) => e.error), s = [o.length ? `Wrote ${i} to ${r.valves.length - o.length} of ${r.valves.length} valves. ${o.map((e) => `${e.name}: ${e.error}`).join(" ")}` : `Wrote ${i} to ${r.valves.length === 1 ? "the valve" : `all ${r.valves.length} valves`}. Read back to confirm they kept it.`, a.length ? `Set the clock on ${a.join(", ")}.` : ""];
			return {
				schedule: r.schedule,
				note: s.filter(Boolean).join(" "),
				error: o.length > 0
			};
		}
	}), [
		e,
		t.id,
		t.mode
	]), f = [];
	for (let e of i) e.error ? f.push(`${e.name} didn't answer: ${e.error}`) : e.pushed_only ? i.some((e) => !e.pushed_only) && f.push(`Zigbee2MQTT has no copy of ${e.name}'s schedule. Saving sends it the days you save.`) : e.complete || f.push(`${e.name} sent ${e.days} of 7 days.`), e.clock && !e.clock.ok && !e.error && f.push(`${e.name}: ${an(e.clock.offset)}. It's set automatically, or when you save.`);
	let h = t.mode === "schedule" ? i.filter((e) => e.schedule_mode === !1) : [];
	h.length && f.push(`${h.map((e) => e.name).join(", ")} ${h.length === 1 ? "isn't" : "aren't"} following the schedule yet: choose Manual and then Schedule again on the Control tab.`), o.length && i.length > 1 && f.push(`The valves have different times on ${o.map(rn).join(", ")}. This shows ${i.find((e) => e.days)?.name ?? "the first valve"}'s; saving a day writes it to them all.`);
	let g = /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
		r ? null : /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "room-schedule-head",
			children: [/* @__PURE__ */ (0, p.jsx)("button", {
				className: "round ghost",
				onClick: () => n?.(),
				"aria-label": "Back to the room",
				children: /* @__PURE__ */ (0, p.jsx)(m, { name: "chevron-left" })
			}), /* @__PURE__ */ (0, p.jsxs)("div", {
				className: "page-title",
				children: [/* @__PURE__ */ (0, p.jsx)("h2", { children: "Schedule" }), /* @__PURE__ */ (0, p.jsxs)("span", {
					className: "muted small",
					children: [
						t.name,
						" · ",
						t.valves.length,
						" valve",
						t.valves.length === 1 ? "" : "s"
					]
				})]
			})]
		}),
		f.length > 0 && /* @__PURE__ */ (0, p.jsx)("ul", {
			className: "room-schedule-notes small",
			children: f.map((e) => /* @__PURE__ */ (0, p.jsx)("li", { children: e }, e))
		}),
		/* @__PURE__ */ (0, p.jsx)(Ve, {
			getHass: e,
			limits: c,
			source: u
		}),
		/* @__PURE__ */ (0, p.jsx)("p", {
			className: "muted small room-schedule-note",
			children: "The valves sleep between check-ins, so reading or saving can take up to a couple of minutes; pressing a valve's dial wakes it. On ZHA, Hive Local keeps each valve's clock set, and checks it again before saving, or the schedule would run at the wrong times."
		})
	] });
	return r ? /* @__PURE__ */ (0, p.jsx)("div", {
		className: "room-schedule room-schedule-page",
		children: g
	}) : /* @__PURE__ */ (0, p.jsx)("div", {
		className: "sheet-backdrop",
		onClick: (e) => {
			e.stopPropagation(), n?.();
		},
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: "sheet heat room-sheet room-schedule",
			role: "dialog",
			"aria-modal": "true",
			"aria-label": `${t.name} schedule`,
			onClick: (e) => e.stopPropagation(),
			children: [/* @__PURE__ */ (0, p.jsx)("span", { className: "sheet-handle" }), g]
		})
	});
}
// src/RoomPage.tsx
function sn({ getHass: e, roomId: t, devices: n, status: r, limits: i, tab: a, onTab: o, onBack: s }) {
	let [c, l] = (0, d.useState)(null), [u, f] = (0, d.useState)(!1);
	(0, d.useEffect)(() => {
		let n = e().connection.subscribeMessage((e) => {
			let n = e.rooms.find((e) => e.id === t) ?? null;
			l(n), f(!n);
		}, { type: "hive_local/rooms/subscribe" });
		return () => {
			n.then((e) => e()).catch(() => {});
		};
	}, [e, t]), (0, d.useEffect)(() => {
		u && s();
	}, [u, s]);
	let m = (0, d.useContext)(ve), [h, g] = (0, d.useState)(a === "schedule");
	if ((0, d.useEffect)(() => {
		a === "schedule" && g(!0);
	}, [a]), !c) return null;
	let _ = n.length > 1, v = r[c.receiver ?? n[0]?.entry_id ?? ""]?.heat, y = [_ ? c.receiver_name : null, ue(c)].filter(Boolean).join(" · ");
	return /* @__PURE__ */ (0, p.jsxs)("div", {
		className: "device-page room-page",
		children: [
			/* @__PURE__ */ (0, p.jsx)(P, {
				title: c.name,
				subtitle: /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [y, se(c) && /* @__PURE__ */ (0, p.jsxs)("span", {
					className: "warn",
					children: [" · ", se(c)]
				})] }),
				tab: a,
				onTab: o,
				onBack: s
			}),
			a === "control" && /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
				/* @__PURE__ */ (0, p.jsx)(he, {
					getHass: e,
					room: c,
					showReceiver: !1,
					limits: i,
					defaultMinutes: v?.boost_minutes ?? 60,
					defaultTemp: v?.boost_temperature ?? 21,
					page: !0
				}),
				/* @__PURE__ */ (0, p.jsx)(tn, {
					getHass: e,
					room: c
				}),
				/* @__PURE__ */ (0, p.jsx)(F, {
					getHass: e,
					room: c
				})
			] }),
			h && /* @__PURE__ */ (0, p.jsx)("div", {
				hidden: a !== "schedule",
				children: m ? /* @__PURE__ */ (0, p.jsx)("p", {
					className: "muted read-only-note",
					children: "Schedules are read from the devices, which needs permission to change the heating."
				}) : /* @__PURE__ */ (0, p.jsx)(on, {
					getHass: e,
					room: c,
					page: !0
				})
			}),
			a === "history" && /* @__PURE__ */ (0, p.jsx)(it, {
				getHass: e,
				devices: n,
				roomId: c.id
			})
		]
	});
}
// src/App.tsx
var cn = [
	{
		id: "overview",
		label: "Overview",
		icon: "view-dashboard-outline"
	},
	{
		id: "devices",
		label: "Devices",
		icon: "devices"
	},
	{
		id: "stats",
		label: "Stats",
		icon: "chart-box-outline"
	},
	{
		id: "settings",
		label: "Settings",
		icon: "tune-variant"
	}
];
function ln({ getHass: e, narrow: t, onToggleMenu: n }) {
	let [r, i] = (0, d.useState)([]), [a, o] = (0, d.useState)(null), [s, c] = (0, d.useState)({}), [l, u] = (0, d.useState)("overview"), [f, h] = (0, d.useState)(null), [_, v] = (0, d.useState)("control"), [y, b] = (0, d.useState)(null), [x, C] = (0, d.useState)(""), [w, T] = (0, d.useState)(!1), [E, D] = (0, d.useState)(null), O = E !== !0;
	(0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/devices" }).then((e) => {
			i(e.devices), o(e.limits), D(!e.read_only), e.read_only && u((e) => e === "settings" ? "overview" : e);
		}).catch((e) => C(S(e))), e().callWS({ type: "hive_local/settings" }).then((e) => T(e.onboarded === !1)).catch(() => {});
		let t = e().connection.subscribeMessage((e) => c(e.status), { type: "hive_local/subscribe" });
		return () => {
			t.then((e) => e()).catch(() => {});
		};
	}, [e]), (0, d.useEffect)(() => {
		let e = () => {
			let e = new URLSearchParams(window.location.search), t = e.get("device"), n = e.get("room");
			(t || n) && (u("overview"), v("control"), n ? (h(null), b(n)) : (b(null), h({
				entry: t,
				channel: e.get("channel") === "water" ? "water" : "heat"
			})), history.replaceState(history.state, "", window.location.pathname));
		};
		return e(), window.addEventListener("location-changed", e), () => window.removeEventListener("location-changed", e);
	}, []);
	let k = (e) => {
		b(e), v("control");
	}, ee = (0, d.useCallback)(() => b(null), []), A = (e, t) => {
		h({
			entry: e,
			channel: t
		}), v("control");
	}, te = (e) => {
		u(e), h(null), b(null);
	}, j = f && r.find((e) => e.entry_id === f.entry), M = O ? cn.filter((e) => e.id !== "settings") : cn;
	return /* @__PURE__ */ (0, p.jsx)(ve.Provider, {
		value: O,
		children: /* @__PURE__ */ (0, p.jsxs)("div", {
			className: O ? "panel read-only" : "panel",
			children: [
				/* @__PURE__ */ (0, p.jsx)("header", { children: /* @__PURE__ */ (0, p.jsxs)("div", {
					className: "toolbar-row",
					children: [
						t && /* @__PURE__ */ (0, p.jsx)("button", {
							className: "menu",
							onClick: n,
							"aria-label": "Menu",
							children: /* @__PURE__ */ (0, p.jsx)(m, { name: "menu" })
						}),
						/* @__PURE__ */ (0, p.jsxs)("div", {
							className: "brand",
							children: [/* @__PURE__ */ (0, p.jsx)(g, {}), /* @__PURE__ */ (0, p.jsx)("h1", { children: "Hive Local" })]
						}),
						/* @__PURE__ */ (0, p.jsx)("nav", {
							className: "tabs",
							role: "tablist",
							children: M.map((e) => /* @__PURE__ */ (0, p.jsxs)("button", {
								role: "tab",
								"aria-selected": e.id === l,
								className: e.id === l ? "on" : "",
								onClick: () => te(e.id),
								children: [/* @__PURE__ */ (0, p.jsx)(m, { name: e.icon }), /* @__PURE__ */ (0, p.jsx)("span", { children: e.label })]
							}, e.id))
						})
					]
				}) }),
				/* @__PURE__ */ (0, p.jsxs)("main", { children: [
					E === !1 && /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "status read-only-note",
						children: [/* @__PURE__ */ (0, p.jsx)(m, { name: "eye-outline" }), " View only: your account can't change the heating."]
					}),
					x && /* @__PURE__ */ (0, p.jsx)("div", {
						className: "status error",
						children: x
					}),
					!r.length && !x && /* @__PURE__ */ (0, p.jsxs)("div", {
						className: "empty-state",
						children: [/* @__PURE__ */ (0, p.jsx)(g, { size: 56 }), /* @__PURE__ */ (0, p.jsx)("p", { children: "No receivers yet. Add one under Settings → Devices & services → Add integration → Hive Local." })]
					}),
					j && a ? /* @__PURE__ */ (0, p.jsx)(ut, {
						getHass: e,
						device: j,
						channel: f.channel,
						info: s[j.entry_id]?.[f.channel],
						limits: a,
						showDevice: r.length > 1,
						tab: _,
						onTab: v,
						onBack: () => h(null)
					}, `${f.entry}-${f.channel}`) : y ? /* @__PURE__ */ (0, p.jsx)(sn, {
						getHass: e,
						roomId: y,
						devices: r,
						status: s,
						limits: a,
						tab: _,
						onTab: v,
						onBack: ee
					}, y) : /* @__PURE__ */ (0, p.jsxs)(p.Fragment, { children: [
						l === "overview" && /* @__PURE__ */ (0, p.jsx)(fe, {
							getHass: e,
							devices: r,
							status: s,
							limits: a,
							onOpenDevice: A,
							onOpenRoom: k
						}),
						l === "devices" && r.length > 0 && /* @__PURE__ */ (0, p.jsx)(pt, {
							getHass: e,
							devices: r,
							status: s,
							onOpenDevice: A
						}),
						l === "stats" && r.length > 0 && /* @__PURE__ */ (0, p.jsx)(it, {
							getHass: e,
							devices: r
						}),
						l === "settings" && !O && r.length > 0 && /* @__PURE__ */ (0, p.jsx)(jt, {
							getHass: e,
							devices: r,
							status: s,
							onSetup: () => T(!0)
						})
					] })
				] }),
				w && !O && r.length > 0 && /* @__PURE__ */ (0, p.jsx)(Xt, {
					getHass: e,
					devices: r,
					status: s,
					onDone: () => {
						T(!1), u("overview"), e().callWS({
							type: "hive_local/settings/set",
							onboarded: !0
						}).catch(() => {});
					}
				})
			]
		})
	});
}
// src/styles.ts
var un = "\n:host {\n  /* One accent for everything that's on or active (heating, hot water, boosting, the selected tab):\n     HA's heating orange. Heating and hot water share it. */\n  --hl-brand: var(--state-climate-heat-color, #ff8100);\n  --hl-heat: var(--hl-brand);\n  /* Main buttons and selected chips use the accent too, not HA's blue. */\n  --hl-accent: var(--hl-brand);\n  --hl-water: var(--hl-brand);\n  --hl-idle: var(--secondary-text-color, #727272);\n  --hl-off: var(--disabled-text-color, #9e9e9e);\n  --hl-off-fill: color-mix(in srgb, var(--secondary-text-color, #888) 18%, transparent);\n  --hl-radius: 18px;\n  --hl-soft: color-mix(in srgb, var(--primary-text-color, #000) 6%, transparent);\n  display: block; height: 100%;\n  background: var(--primary-background-color);\n  color: var(--primary-text-color);\n  font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, sans-serif));\n  -webkit-font-smoothing: antialiased;\n}\n* { box-sizing: border-box; }\n.panel { min-height: 100%; background: var(--primary-background-color); }\n.icon-wrap { display: inline-flex; align-items: center; justify-content: center; line-height: 0; --mdc-icon-size: 20px; }\n.spacer { flex: 1; }\n.muted { color: var(--secondary-text-color); font-size: 14px; }\n.small { font-size: 12px; }\n\n/* Header: logo and title, with the tabs inline beside them (they wrap to a row of their own when there's no room) */\nheader { position: sticky; top: 0; z-index: 2; background: var(--app-header-background-color, var(--primary-color)); color: var(--app-header-text-color, #fff); border-bottom: var(--app-header-border-bottom, none); }\n/* In the companion app HA already places the panel below the status bar / Dynamic Island,\n   leaving that strip in its own colour. Paint the header's colour up into it, as HA's own\n   top bars reach it. Nothing shows where there's no safe area (desktop, browsers). */\nheader::before { content: \"\"; position: absolute; left: 0; right: 0; bottom: 100%; height: env(safe-area-inset-top, 0px); background: inherit; pointer-events: none; }\n.toolbar-row { display: flex; align-items: center; flex-wrap: wrap; column-gap: 20px; min-height: 56px; padding: 0 16px; }\n.brand { display: flex; align-items: center; gap: 10px; height: 56px; flex: none; }\n.toolbar-row h1 { font-size: 20px; font-weight: 400; margin: 0; white-space: nowrap; }\n.logo-mark { display: block; flex: none; }\n.empty-state .logo-mark { opacity: .9; }\n.toolbar-row .menu { background: transparent; border: 0; color: inherit; padding: 8px; margin-left: -8px; margin-right: -10px; border-radius: 50%; }\n.toolbar-row .menu:hover { background: rgba(255,255,255,.12); }\n/* Pills. flex-shrink 0: when they don't fit beside the logo, the tabs wrap onto their own row instead of squashing. */\n.tabs { display: flex; align-items: center; gap: 4px; flex: 1 0 auto; padding: 10px 0; margin: 0 -8px 0 -4px; overflow-x: auto; scrollbar-width: none; }\n.tabs::-webkit-scrollbar { display: none; }\n.tabs button { flex: none; display: inline-flex; align-items: center; gap: 8px; height: 36px; border: 0; border-radius: 999px; background: transparent; color: inherit; opacity: .75; padding: 0 14px; font-weight: 500; letter-spacing: .01em; }\n.tabs button:hover:not(:disabled) { opacity: .95; background: color-mix(in srgb, currentColor 7%, transparent); }\n.tabs button:active:not(:disabled) { transform: none; }\n.tabs button.on, .tabs button.on:hover:not(:disabled) { opacity: 1; background: color-mix(in srgb, currentColor 13%, transparent); }\n.tabs .icon-wrap { --mdc-icon-size: 18px; }\n\nmain { max-width: 1040px; margin: 0 auto; padding: 20px 16px 32px; display: flex; flex-direction: column; gap: 16px; }\n.stack { display: flex; flex-direction: column; gap: 16px; }\n\n/* Cards */\n.card { background: var(--card-background-color); border-radius: var(--hl-radius); border: 1px solid var(--divider-color); padding: 18px; display: flex; flex-direction: column; gap: 14px; }\n.title { display: flex; align-items: center; gap: 12px; }\n.card.heat { --hl-accent: var(--hl-heat); }\n.card.water { --hl-accent: var(--hl-water); }\nh2 { font-size: 18px; font-weight: 500; margin: 0; }\nh3 { font-size: 13px; font-weight: 500; text-transform: uppercase; letter-spacing: .06em; color: var(--secondary-text-color); margin: 6px 0 -4px; }\n\n/* Controls */\nbutton { font: inherit; font-size: 14px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 14px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); cursor: pointer; transition: background .15s, border-color .15s, opacity .15s, transform .1s; }\nbutton:hover:not(:disabled) { background: var(--hl-soft); }\nbutton:active:not(:disabled) { transform: scale(.98); }\nbutton:disabled { opacity: .45; cursor: default; }\nbutton:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }\nbutton.primary { background: var(--hl-accent, var(--primary-color)); color: var(--text-primary-color, #fff); border-color: transparent; }\nbutton.primary:hover:not(:disabled) { background: var(--hl-accent, var(--primary-color)); filter: brightness(1.08); }\nbutton.ghost { border-color: transparent; background: transparent; color: var(--secondary-text-color); padding-right: 6px; }\nbutton.round { width: 36px; height: 36px; padding: 0; border-radius: 50%; }\nbutton.danger { color: var(--error-color); border-color: transparent; background: transparent; }\nselect, input[type=time], input[type=text] { font: inherit; font-size: 14px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); color-scheme: light dark; }\n.toolbar, .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }\n\n.segmented { display: inline-flex; padding: 3px; gap: 3px; border-radius: 12px; background: var(--hl-soft); }\n.segmented.full { display: flex; }\n.segmented.full button { flex: 1; }\n.segmented button { border: 0; border-radius: 9px; background: transparent; padding: 7px 12px; color: var(--secondary-text-color); }\n.segmented button.on { background: var(--card-background-color); color: var(--primary-text-color); font-weight: 500; }\n\n.chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500; padding: 4px 10px; border-radius: 999px; background: var(--hl-soft); color: var(--secondary-text-color); white-space: nowrap; }\n.chip .icon-wrap { --mdc-icon-size: 14px; }\n.chip.unsaved { background: color-mix(in srgb, var(--warning-color, #ffa600) 18%, transparent); color: var(--warning-color, #ffa600); }\n\n.status { padding: 10px 14px; border-radius: 10px; font-size: 14px; background: var(--hl-soft); }\n.status.ok { background: color-mix(in srgb, var(--success-color, #43a047) 14%, transparent); }\n.status.error { background: color-mix(in srgb, var(--error-color, #db4437) 14%, transparent); color: var(--error-color); }\n.status.busy { opacity: .8; }\n\n.empty-state { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; padding: 48px 16px; color: var(--secondary-text-color); }\n.empty-state .icon-wrap { --mdc-icon-size: 48px; opacity: .5; }\n\n/* Overview: quick actions, filter pills and device cards */\n.home { display: flex; flex-direction: column; gap: 12px; }\n.home-section { font-size: 19px; font-weight: 700; letter-spacing: -.01em; text-transform: none; letter-spacing: 0; color: var(--primary-text-color); margin: 6px 0 0; }\n.quick { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 2px 2px 6px; margin: 0 -2px; }\n.quick::-webkit-scrollbar { display: none; }\n.quick-action { flex: none; padding: 0; gap: 0; border-radius: 14px; overflow: hidden; align-items: stretch; background: var(--card-background-color); }\n.quick-icon { padding-left: 14px; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color); }\n.quick-icon .icon-wrap { --mdc-icon-size: 22px; }\n.quick-label { padding: 14px 16px 14px 10px; white-space: nowrap; }\n.pills { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 2px; }\n.pills::-webkit-scrollbar { display: none; }\n.pill { flex: none; border-radius: 999px; padding: 8px 16px; background: var(--card-background-color); }\n.pill .icon-wrap { --mdc-icon-size: 18px; }\n.pill.on, .pill.on:hover:not(:disabled) { background: var(--hl-brand); color: #fff; border-color: transparent; font-weight: 500; }\n/* Cards in a row share its height. */\n.device-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 12px; align-items: stretch; }\n.card.device { padding: 0; gap: 0; overflow: hidden; height: 100%; }\n.device-head { flex: 1; display: flex; flex-direction: column; gap: 12px; padding: 18px 18px 20px; cursor: pointer; outline: none; transition: background .15s; }\n.device-head:hover { background: color-mix(in srgb, var(--primary-text-color) 3%, transparent); }\n.device-head:focus-visible { box-shadow: inset 0 0 0 2px var(--primary-color); }\n.device-row { display: flex; align-items: center; gap: 12px; }\n/* Our own icon tile: a rounded square with the logo's warm gradient (not a diamond). */\n/* Icons: grey, in a shaded rounded box. */\n.device-icon { width: 40px; height: 40px; flex: none; border-radius: 10px; display: flex; align-items: center; justify-content: center; color: var(--secondary-text-color); background: var(--hl-soft); }\n.device-icon .icon-wrap { --mdc-icon-size: 22px; }\n.device-name { display: flex; flex-direction: column; min-width: 0; flex: 1; font-size: 17px; font-weight: 500; }\n.device-name .small { font-weight: 400; }\n.device-status { font-size: 14px; color: var(--secondary-text-color); white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }\n.device-status b { color: var(--primary-text-color); font-weight: 600; }\n.status-icon { --mdc-icon-size: 18px; color: var(--hl-heat); }\n.water .status-icon { color: var(--hl-water); }\n.device-big { flex: 1; font-size: 54px; font-weight: 400; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; display: grid; grid-template-columns: auto 1fr; }\n.device-big span { font-size: 30px; line-height: 1.1; }\n.device-big small { grid-column: 1 / -1; font-size: 13px; letter-spacing: 0; color: var(--secondary-text-color); margin-top: 4px; font-weight: 400; }\n.device-action { min-width: 120px; height: 50px; border-radius: 14px; border: 0; font-size: 17px; font-weight: 500; color: var(--hl-brand); background: color-mix(in srgb, var(--hl-brand) 12%, transparent); }\n.device-action:hover:not(:disabled) { background: color-mix(in srgb, var(--hl-brand) 20%, transparent); }\n.device-action.boosting, .device-action.boosting:hover:not(:disabled) { color: #fff; background: var(--hl-accent); }\n.status-icon.done { color: var(--success-color, #43a047); }\n.status-icon.away { color: var(--secondary-text-color); }\n.stop-square { width: 16px; height: 16px; border-radius: 3px; background: currentColor; }\n.device.heat { --hl-accent: var(--hl-heat); }\n.device.water { --hl-accent: var(--hl-water); }\n.device-name .warn { color: var(--warning-color, #ffa600); font-weight: 500; }\n\n\n.device-body { display: flex; flex-direction: column; gap: 14px; padding: 4px 16px 16px; border-top: 1px solid var(--divider-color); }\n\n/* Boost sheet: slides up from the bottom on phones, a centred dialog on wider screens */\n.sheet-backdrop { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.45); animation: hl-fade .15s ease-out; }\n.sheet { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 18px; padding: 14px 20px 18px; border-radius: 24px; background: var(--card-background-color); color: var(--primary-text-color); }\n.sheet.heat { --hl-accent: var(--hl-heat); }\n.sheet.water { --hl-accent: var(--hl-water); }\n.sheet-handle { align-self: center; width: 40px; height: 4px; border-radius: 2px; background: var(--divider-color); }\n.sheet-title { display: flex; flex-direction: column; align-items: center; gap: 2px; text-align: center; }\n.sheet-title h2 { font-size: 24px; }\n.sheet-field { display: flex; flex-direction: column; gap: 10px; }\n.sheet-label { font-size: 14px; color: var(--secondary-text-color); }\n.sheet-temp { display: flex; align-items: center; gap: 12px; }\n.sheet-step { width: 52px; height: 52px; flex: none; border-color: var(--divider-color); }\n.sheet-step .icon-wrap { --mdc-icon-size: 24px; }\n.sheet-temp-value { flex: 1; text-align: center; padding: 14px 0; border-radius: 18px; color: #fff; font-size: 44px; font-weight: 300; font-variant-numeric: tabular-nums; background: linear-gradient(135deg, #FF9F43, #F0532B); }\n.sheet-lengths { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 8px; }\n.sheet-lengths button { height: 46px; padding: 0 6px; border-radius: 12px; }\n.sheet-lengths button.on, .sheet-lengths button.on:hover:not(:disabled) { background: var(--hl-accent); border-color: transparent; color: #fff; font-weight: 500; }\n.sheet-live { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 18px; padding: 8px 0; }\n.sheet-live .icon-wrap { --mdc-icon-size: 22px; color: var(--secondary-text-color); }\n.sheet-go { height: 52px; border: 0; border-radius: 14px; font-size: 16px; font-weight: 600; color: #fff; background: var(--hl-accent); }\n.sheet-go:hover:not(:disabled) { background: var(--hl-accent); filter: brightness(1.06); }\n.sheet-go.stop { color: var(--error-color, #db4437); background: color-mix(in srgb, var(--error-color, #db4437) 12%, transparent); }\n.sheet-cancel { align-self: center; padding: 8px 16px; font-size: 15px; }\n@keyframes hl-fade { from { opacity: 0; } }\n@keyframes hl-rise { from { transform: translateY(40px); opacity: 0; } }\n\n/* Device controls (opened from a card) */\n.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }\n.channel { gap: 16px; }\n.holiday-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; background: var(--hl-soft); }\n.holiday-row > .icon-wrap { --mdc-icon-size: 20px; color: var(--secondary-text-color); }\n.holiday-text { flex: 1; }\n.holiday-row > button { padding: 6px 12px; }\n.target-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-top: 8px; }\n.target-text { display: flex; flex-direction: column; gap: 2px; }\n.target-label { font-size: 16px; font-weight: 500; }\n.target-control { display: inline-flex; align-items: center; gap: 6px; padding: 4px; border-radius: 999px; background: var(--hl-soft); }\n.target-btn { width: 44px; height: 44px; background: var(--card-background-color); }\n.target-btn .icon-wrap { --mdc-icon-size: 22px; }\n.target-value { min-width: 76px; text-align: center; font-size: 24px; font-weight: 500; font-variant-numeric: tabular-nums; }\n.target-value.pending { color: var(--hl-heat); }\n\n.stepper { display: inline-flex; align-items: center; gap: 4px; padding: 2px; border-radius: 999px; background: var(--hl-soft); }\n.stepper button.round { border-color: transparent; background: transparent; width: 32px; height: 32px; }\n.stepper button.round:hover { background: var(--card-background-color); }\n.stepper-value { min-width: 56px; text-align: center; font-variant-numeric: tabular-nums; font-weight: 500; }\n\n/* Schedule: a status line, a strip of day circles, and the day's time slots */\n.sched { display: flex; flex-direction: column; gap: 14px; position: relative; padding-bottom: 72px; }\n\n.sched-head { position: relative; display: flex; flex-direction: column; gap: 10px; }\n.sched-status { margin: 0; font-size: 14px; }\n/* Read, Earlier versions, Profiles and Copy: one row of labelled pills under the status line that scrolls sideways when it doesn't fit. */\n.sched-tools { display: flex; gap: 8px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; }\n.sched-tools::-webkit-scrollbar { display: none; }\n.sched-tool { flex: none; gap: 6px; padding: 8px 14px 8px 11px; border-radius: 999px; border: 1px solid var(--divider-color); background: transparent; color: var(--primary-text-color); font-size: 14px; font-weight: 500; white-space: nowrap; }\n.sched-tool .icon-wrap { --mdc-icon-size: 18px; color: var(--secondary-text-color); }\n.sched-tool:hover:not(:disabled) { background: var(--hl-soft); }\n.sched-tool[aria-expanded=\"true\"] { background: var(--hl-soft); border-color: var(--secondary-text-color); }\n.sched-tools-wrap { position: relative; }\n/* On a phone the row runs to the screen's edges. */\n@media (max-width: 600px) { .sched-tools-wrap { margin: 0 -16px; } .sched-tools { padding: 0 16px; scroll-padding: 0 16px; } }\n/* On a phone the row fades out at an end with more to scroll to, and a grey chevron there scrolls it along. */\n.sched-tools.more-right { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 110px), transparent calc(100% - 40px)); mask-image: linear-gradient(to right, #000 calc(100% - 110px), transparent calc(100% - 40px)); }\n.sched-tools.more-left { -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 110px), transparent calc(100% - 40px)); mask-image: linear-gradient(to left, #000 calc(100% - 110px), transparent calc(100% - 40px)); }\n.sched-tools.more-left.more-right { -webkit-mask-image: linear-gradient(to right, transparent 40px, #000 110px, #000 calc(100% - 110px), transparent calc(100% - 40px)); mask-image: linear-gradient(to right, transparent 40px, #000 110px, #000 calc(100% - 110px), transparent calc(100% - 40px)); }\n.sched-more { position: absolute; top: 0; bottom: 0; z-index: 1; width: 48px; padding: 0; border: 0; border-radius: 0; background: none; color: var(--secondary-text-color); }\n.sched-more .icon-wrap { --mdc-icon-size: 26px; }\n.sched-more.right { right: 0; justify-content: flex-end; padding-right: 10px; }\n.sched-more.left { left: 0; justify-content: flex-start; padding-left: 10px; }\n.sched-more:hover:not(:disabled) { background: none; color: var(--primary-text-color); }\n/* The menu hangs off the head, not the pill, so the scrolling row doesn't clip it. */\n.sched-copy { display: contents; }\n.sched-menu-backdrop { position: fixed; inset: 0; z-index: 4; }\n.sched-menu { position: absolute; right: 0; top: calc(100% + 6px); z-index: 5; min-width: 240px; display: flex; flex-direction: column; padding: 6px; border-radius: 14px; background: var(--card-background-color); border: 1px solid var(--divider-color); }\n.sched-menu button { justify-content: flex-start; border: 0; border-radius: 10px; padding: 11px 12px; background: transparent; white-space: nowrap; }\n.sched-menu button:hover:not(:disabled) { background: var(--hl-soft); }\n.sched-days { display: flex; justify-content: space-between; gap: 4px; padding: 12px 10px; border-radius: 16px; background: color-mix(in srgb, var(--hl-brand) 7%, var(--card-background-color)); border: 1px solid var(--divider-color); }\n.sched-day { position: relative; width: 44px; height: 44px; padding: 0; border-radius: 50%; border: 2px solid transparent; background: transparent; font-size: 18px; font-weight: 500; color: var(--primary-text-color); }\n.sched-day:hover:not(:disabled) { background: color-mix(in srgb, var(--hl-brand) 10%, transparent); }\n.sched-day.today { border-color: var(--hl-brand); color: var(--hl-brand); }\n.sched-day.on, .sched-day.on:hover:not(:disabled) { background: var(--hl-brand); border-color: var(--hl-brand); color: #fff; }\n.sched-dot { position: absolute; top: 2px; right: 2px; width: 8px; height: 8px; border-radius: 50%; background: var(--warning-color, #ffa600); border: 2px solid var(--card-background-color); }\n.sched-list { display: flex; flex-direction: column; gap: 4px; }\n.sched-empty { margin: 8px 4px; }\n.slot { justify-content: flex-start; gap: 18px; padding: 10px 8px; border: 0; border-radius: 16px; background: transparent; text-align: left; }\n.slot:hover:not(:disabled) { background: var(--hl-soft); }\n.slot-badge { width: 58px; height: 58px; flex: none; border-radius: 50%; border: 3px solid var(--hl-brand); display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 500; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }\n.slot-badge.off { border-color: var(--divider-color); color: var(--secondary-text-color); }\n.slot-badge.off .icon-wrap, .slot-badge.add .icon-wrap { --mdc-icon-size: 24px; }\n.slot-badge.add { border: 2px dashed var(--divider-color); color: var(--secondary-text-color); }\n.slot-time { flex: 1; font-size: 20px; font-variant-numeric: tabular-nums; }\n.slot-add .slot-time { font-size: 16px; color: var(--secondary-text-color); }\n.slot-chev { color: var(--secondary-text-color); }\n/* Unwritten changes: a dark bar across the bottom, above the tab bar on phones. */\n.sched-save { position: sticky; bottom: 16px; z-index: 2; display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 16px; border-radius: 16px; background: var(--primary-text-color); color: var(--card-background-color); }\n.sched-save-icon { --mdc-icon-size: 20px; opacity: .8; }\n.sched-undo { border: 0; background: transparent; color: inherit; opacity: .8; padding: 10px 12px; }\n.sched-undo:hover:not(:disabled) { background: color-mix(in srgb, var(--card-background-color) 12%, transparent); opacity: 1; }\n.sched-write { border: 0; border-radius: 12px; padding: 10px 20px; background: var(--hl-brand); color: #fff; font-weight: 600; }\n.sched-write:hover:not(:disabled) { background: var(--hl-brand); filter: brightness(1.06); }\n.sched-changed { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; }\n.fab-wrap { position: fixed; right: 24px; bottom: 24px; z-index: 4; }\n/* A user who may not change the heating (#130): controls that change something are hidden. */\n.read-only .write { display: none !important; }\n/* ...and what those controls showed, as text, only for that user. */\n.view-only { display: none; }\n.read-only .view-only { display: inline; }\n.read-only-note { display: flex; align-items: center; gap: 8px; color: var(--secondary-text-color); }\n.fab { width: 56px; height: 56px; padding: 0; border-radius: 50%; border: 0; background: var(--hl-brand); color: #fff; }\n.fab:hover:not(:disabled) { background: var(--hl-brand); filter: brightness(1.06); }\n.fab .icon-wrap { --mdc-icon-size: 26px; }\n.sheet-time { font: inherit; font-size: 28px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--divider-color); background: var(--card-background-color); color: var(--primary-text-color); color-scheme: light dark; text-align: center; }\n.sheet-note { margin: -6px 0 0; text-align: center; }\n/* Schedule versions and profiles (ScheduleLibrary.tsx). */\n.lib-sheet { max-height: calc(100vh - 32px); overflow-y: auto; gap: 14px; }\n.lib-sheet .sheet-title .muted { max-width: 360px; }\n.lib-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; border: 1px solid var(--divider-color); border-radius: 14px; }\n.lib-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; }\n.lib-row + .lib-row { border-top: 1px solid var(--divider-color); }\n.lib-icon { flex: none; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--hl-soft); color: var(--secondary-text-color); --mdc-icon-size: 20px; }\n.lib-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }\n.lib-name { display: flex; align-items: center; gap: 8px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.lib-chip { font-size: 11px; font-weight: 500; padding: 1px 8px; border-radius: 999px; background: var(--hl-soft); color: var(--secondary-text-color); }\n.lib-row > button { flex: none; }\n.lib-empty { margin: 0; text-align: center; }\n.lib-save { display: flex; flex-direction: column; gap: 8px; }\n.lib-save-row { display: flex; gap: 8px; }\n.lib-save-row input { flex: 1; min-width: 0; }\n.room-sheet { max-height: calc(100vh - 32px); overflow-y: auto; }\n.room-sheet .sheet-live .heating { color: var(--hl-heat); }\n.room-sheet-actions { display: flex; justify-content: space-between; align-items: center; }\n.room-sheet-actions .sheet-cancel { align-self: auto; }\n.room-sensor-note { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: -8px; text-align: center; --mdc-icon-size: 16px; }\n.room-sensor-note.warn { color: var(--warning-color, #ffa600); }\n.sensor-toggle { display: flex; flex-direction: column; gap: 6px; max-width: 420px; }\n.sensor-toggle-main { justify-content: flex-start; gap: 12px; padding: 11px 14px; border: 1px solid var(--divider-color); border-radius: 12px; background: transparent; text-align: left; }\n.sensor-toggle-main:hover:not(:disabled) { background: transparent; }\n.sensor-toggle .warn { color: var(--warning-color, #ffa600); }\n.window-legend { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; max-width: 420px; }\n.window-legend .segmented button { padding: 5px 12px; font-size: 13px; }\n.window-how { display: flex; align-items: flex-start; gap: 10px; max-width: 420px; padding: 10px 12px; border-radius: 12px; background: var(--hl-soft); font-size: 13px; color: var(--secondary-text-color); }\n.window-how ha-icon { --mdc-icon-size: 18px; flex: none; margin-top: -1px; }\n.window-list { max-width: 420px; max-height: 260px; margin-top: 4px; }\n.window-kind { display: inline-flex; color: var(--secondary-text-color); }\n.window-kind ha-icon { --mdc-icon-size: 20px; }\n.window-kind.open { color: var(--warning-color, #ffa600); }\n.window-group { padding: 8px 14px 6px; border-top: 1px solid var(--divider-color); font-size: 12px; font-weight: 500; color: var(--secondary-text-color); background: var(--hl-soft); }\n.window-group + .valve-pick { border-top: 1px solid var(--divider-color); }\n.page-title .warn { color: var(--warning-color, #ffa600); font-weight: 500; }\n.room-schedule { max-width: 520px; gap: 14px; }\n.room-schedule-head { display: flex; align-items: center; gap: 10px; }\n.room-schedule-head .page-title { flex: 1; min-width: 0; }\n.room-schedule-head h2 { font-size: 20px; }\n.room-schedule-note { margin: 0; }\n.room-schedule-notes { margin: 0; padding: 10px 14px 10px 28px; border-radius: 10px; background: color-mix(in srgb, var(--warning-color, #ffa600) 12%, transparent); display: flex; flex-direction: column; gap: 4px; }\n/* In a dialog the save bar sticks to its bottom instead of the page's. */\n.sched.embedded { padding-bottom: 0; }\n.sched.embedded .sched-save { bottom: 0; }\n.valve-count { margin-left: 8px; padding: 2px 8px; border-radius: 999px; font-size: 12px; background: color-mix(in srgb, var(--hl-brand) 14%, transparent); color: var(--hl-brand); }\n.valve-picker { display: flex; flex-direction: column; gap: 8px; }\n.valve-search { display: flex; align-items: center; gap: 8px; padding: 0 6px 0 12px; border-radius: 12px; background: var(--hl-soft); color: var(--secondary-text-color); --mdc-icon-size: 20px; }\n.valve-search input { flex: 1; min-width: 0; font: inherit; font-size: 15px; padding: 10px 0; border: 0; background: transparent; color: var(--primary-text-color); outline: none; }\n.valve-search input::-webkit-search-cancel-button { display: none; }\n.valve-search .round { width: 30px; height: 30px; }\n.valve-search:focus-within { outline: 2px solid var(--primary-color); outline-offset: 0; }\n.valve-list { display: flex; flex-direction: column; border: 1px solid var(--divider-color); border-radius: 14px; overflow-y: auto; max-height: 300px; overscroll-behavior: contain; }\n.valve-pick { flex: none; display: flex; align-items: center; gap: 8px; padding-right: 10px; }\n.valve-pick + .valve-pick { border-top: 1px solid var(--divider-color); }\n.valve-pick.on { background: color-mix(in srgb, var(--hl-brand) 7%, transparent); }\n.valve-pick-main { flex: 1; min-width: 0; justify-content: flex-start; gap: 12px; padding: 11px 6px 11px 14px; border: 0; border-radius: 0; background: transparent; text-align: left; }\n.valve-pick-main:hover:not(:disabled) { background: transparent; }\n.valve-check { width: 22px; height: 22px; flex: none; border-radius: 50%; border: 1.5px solid var(--divider-color); display: flex; align-items: center; justify-content: center; --mdc-icon-size: 16px; color: #fff; }\n.valve-check.on { background: var(--hl-brand); border-color: var(--hl-brand); }\n.valve-pick-text { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 14.5px; }\n.valve-pick-read { color: var(--secondary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }\n.valve-pick .warn { color: var(--warning-color, #ffa600); }\n.valve-find { flex: none; padding: 5px 10px; border-radius: 999px; font-size: 12.5px; color: var(--secondary-text-color); --mdc-icon-size: 16px; }\n.valve-find.on, .valve-find.on:disabled { opacity: 1; border-color: var(--hl-brand); color: var(--hl-brand); background: color-mix(in srgb, var(--hl-brand) 10%, transparent); }\n.setup-intro { text-align: center; margin: -6px 8px 0; line-height: 1.45; }\n.setup-list { display: flex; flex-direction: column; gap: 8px; }\n.setup-room { display: flex; flex-direction: column; gap: 8px; border: 1px solid var(--divider-color); border-radius: 14px; padding-bottom: 0; }\n.setup-room.on { border-color: var(--hl-brand); background: color-mix(in srgb, var(--hl-brand) 6%, transparent); }\n.setup-room.on select { margin: 0 14px 12px 48px; }\n.setup-room-main { justify-content: flex-start; align-items: flex-start; gap: 12px; padding: 12px 14px; border: 0; background: transparent; text-align: left; }\n.setup-room-main:hover:not(:disabled) { background: transparent; }\n.setup-room-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; font-size: 15px; font-weight: 500; }\n.setup-room-text .muted { font-weight: 400; }\n.room-sheet.room-editor h2 { text-align: center; font-size: 22px; }\n.danger-text { color: var(--error-color, #db4437); }\n\n/* Rooms */\n.zone { display: flex; flex-direction: column; gap: 10px; }\n.zone h3 { margin: 4px 0 0; }\n/* Room for the + button under the last room / device. */\n.devices-page { padding-bottom: 72px; }\n.add-options { display: flex; flex-direction: column; gap: 8px; }\n.add-option { justify-content: flex-start; gap: 14px; padding: 14px; border-radius: 16px; text-align: left; }\n.add-text { flex: 1; display: flex; flex-direction: column; gap: 2px; }\n.add-text b { font-size: 16px; font-weight: 500; }\n.room.heating { --hl-accent: var(--hl-heat); }\n.chip.heating { background: color-mix(in srgb, var(--hl-heat) 16%, transparent); color: var(--hl-heat); }\n.valves { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }\n.valve { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-top: 1px solid var(--divider-color); font-size: 14px; }\n.valve.off { opacity: .6; }\n.valve-icon { color: var(--secondary-text-color); --mdc-icon-size: 18px; }\n.valve-icon.heating { color: var(--hl-heat); }\n.valve-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.valve-temps { font-variant-numeric: tabular-nums; white-space: nowrap; }\n.battery { display: inline-flex; align-items: center; gap: 3px; font-size: 12px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }\n.battery .icon-wrap { --mdc-icon-size: 16px; }\n.battery.low { color: var(--warning-color, #ffa600); font-weight: 500; }\n.room-editor h2 { margin: 0; }\n.field { display: flex; flex-direction: column; gap: 6px; border: 0; padding: 0; margin: 0; min-width: 0; }\n.field > span, .field legend { font-size: 13px; font-weight: 500; color: var(--secondary-text-color); padding: 0; margin-bottom: 6px; }\n.field input[type=text], .field select { width: 100%; max-width: 420px; }\n.pick { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; cursor: pointer; }\n\n/* A device's own page (heating or hot water), opened from its Overview card */\n.device-page { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 640px; margin: 0 auto; }\n.device-page .history { max-width: none; }\n.page-head { display: flex; align-items: center; gap: 6px; margin-left: -8px; }\n.page-head .round { width: 44px; height: 44px; }\n.page-head .round .icon-wrap { --mdc-icon-size: 26px; }\n.page-title { display: flex; flex-direction: column; }\n.page-title h2 { font-size: 24px; font-weight: 700; }\n.page-tabs { margin-top: -6px; }\n.card.device.page .device-head { cursor: default; }\n.room-device.off { opacity: .6; }\n/* Devices tab: about the hardware, not controlling it */\n.card.hw { gap: 12px; padding: 18px; }\n.card.hw.off .device-name, .card.hw.off .facts { opacity: .6; }\n.hw-head { display: flex; align-items: center; gap: 12px; }\n.online { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; }\n.online i { width: 8px; height: 8px; border-radius: 50%; background: var(--success-color, #43a047); }\n.online.no { color: var(--warning-color, #ffa600); }\n.online.no i { background: var(--warning-color, #ffa600); }\n.facts { display: flex; flex-wrap: wrap; gap: 6px; }\n.fact { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: 999px; background: var(--hl-soft); font-size: 13px; color: var(--secondary-text-color); }\n.fact .icon-wrap { --mdc-icon-size: 15px; }\n.fact.warn { color: var(--warning-color, #ffa600); background: color-mix(in srgb, var(--warning-color, #ffa600) 14%, transparent); font-weight: 500; }\n.hw-links { display: flex; gap: 8px; border-top: 1px solid var(--divider-color); margin: 0 -18px -18px; padding: 6px 8px; }\n.hw-link { flex: 1; justify-content: space-between; border: 0; background: transparent; padding: 10px; font-weight: 500; }\n.hw-link .icon-wrap { color: var(--secondary-text-color); }\n/* The page title already names it. */\n.card.device.page .device-icon, .card.device.page .device-name { display: none; }\n.history-title { font-size: 24px; font-weight: 700; margin: 4px 0 -4px; }\n.card.device.page .device-head:hover { background: transparent; }\n\n/* Stats: heating history, after the Hive app's */\n.history { display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 640px; margin: 0 auto; }\n/* Underlined tabs: receivers on Stats, Control · Schedule · History on a device page. */\n.history-tabs, .page-tabs { display: flex; border-bottom: 1px solid var(--divider-color); overflow-x: auto; scrollbar-width: none; }\n.history-tabs button, .page-tabs button { flex: 1 0 auto; border: 0; border-radius: 0; background: transparent; padding: 12px 16px; color: var(--secondary-text-color); border-bottom: 2px solid transparent; margin-bottom: -1px; }\n.history-tabs button.on, .page-tabs button.on { color: var(--hl-brand); border-bottom-color: var(--hl-brand); font-weight: 500; }\n.history-controls { display: flex; justify-content: space-between; gap: 12px; }\n.history-toggle { display: inline-flex; gap: 2px; padding: 4px; border-radius: 999px; background: var(--hl-soft); }\n.history-toggle button { min-width: 44px; height: 40px; padding: 0 14px; border: 0; border-radius: 999px; background: transparent; font-weight: 600; color: var(--primary-text-color); }\n.history-toggle button.wide { min-width: 60px; }\n.history-toggle button.on, .history-toggle button.on:hover:not(:disabled) { background: var(--hl-brand); color: #fff; }\n.history-toggle .icon-wrap { --mdc-icon-size: 22px; }\n.history-date { display: flex; align-items: center; justify-content: space-between; }\n.history-date .round { width: 40px; height: 40px; }\n.history-range { display: inline-flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: 999px; background: color-mix(in srgb, var(--hl-brand) 10%, transparent); color: var(--hl-brand); font-weight: 500; }\n.history-range .icon-wrap { --mdc-icon-size: 18px; }\n.history-summary { display: flex; align-items: center; padding: 22px 12px; border-radius: 18px; background: color-mix(in srgb, var(--hl-brand) 7%, var(--card-background-color)); border: 1px solid var(--divider-color); }\n.history-summary > div { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }\n.history-summary b { font-size: 30px; font-weight: 500; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }\n.history-summary i { width: 1px; align-self: stretch; background: var(--divider-color); }\n.history-note { margin: -6px 0 0; text-align: center; }\n.history-empty { text-align: center; margin: 24px 0; }\n.history-rows { display: flex; flex-direction: column; gap: 6px; }\n.history-key { align-self: flex-end; display: inline-flex; align-items: center; gap: 4px; }\n.history-key .icon-wrap { --mdc-icon-size: 16px; }\n.history-row { display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 12px; min-height: 40px; }\n.history-day { font-size: 15px; color: var(--secondary-text-color); white-space: nowrap; }\n.history-day span { display: inline-block; min-width: 20px; margin-left: 4px; }\n.history-bar { display: flex; align-items: center; gap: 8px; min-width: 0; }\n.history-bar i { display: block; height: 14px; max-width: calc(100% - 64px); border-radius: 999px; background: var(--hl-brand); flex: none; }\n.history-value { font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }\n.history-temps { display: inline-flex; gap: 10px; padding: 4px 10px; border-radius: 10px; background: var(--hl-soft); font-size: 13px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }\n.history-temps span { color: var(--primary-text-color); }\n.history-row.with-outdoor { grid-template-columns: 64px 1fr auto auto; }\n.history-key.with-outdoor { display: flex; justify-content: flex-end; gap: 16px; align-self: stretch; }\n.history-key span { display: inline-flex; align-items: center; gap: 4px; }\n.history-outdoor { min-width: 52px; text-align: right; font-size: 13px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; white-space: nowrap; }\n.history-hint { text-align: center; margin: 0; }\n.insights { display: flex; flex-direction: column; gap: 12px; padding: 14px 16px 16px; border-radius: 18px; border: 1px solid var(--divider-color); }\n.insights-head { display: flex; align-items: center; gap: 12px; }\n.insight { display: flex; flex-direction: column; gap: 2px; padding-left: 52px; }\n.insight b { font-weight: 500; }\n.insight b.warn { color: var(--warning-color, #ffa600); }\n\n/* Settings: a menu of sub-menus, grouped rows like a phone's settings */\n.settings { display: flex; flex-direction: column; gap: 20px; width: 100%; max-width: 640px; margin: 0 auto; }\n.settings-head { display: flex; flex-direction: column; gap: 4px; margin: 0 4px; }\n.settings-head p { margin: 0; line-height: 1.45; }\n.settings-subpage { display: flex; flex-direction: column; gap: 14px; }\n.settings-subpage .page-head { align-items: flex-start; }\n.settings-subpage .page-title { min-width: 0; padding-top: 6px; }\n.settings-help { margin: 0; line-height: 1.45; }\n.settings-group { display: flex; flex-direction: column; border: 1px solid var(--divider-color); border-radius: var(--hl-radius); background: var(--card-background-color); overflow: hidden; box-shadow: 0 1px 2px color-mix(in srgb, var(--primary-text-color) 4%, transparent); }\n.settings-row { display: flex; align-items: center; gap: 14px; padding: 14px 16px; min-height: 68px; flex-wrap: wrap; text-align: left; width: 100%; border: 0; border-radius: 0; background: transparent; justify-content: flex-start; transition: background .15s; }\n/* Dividers start after the icon tile, like a phone's settings. */\n.settings-group > * + * { position: relative; }\n.settings-group > * + *::before { content: \"\"; position: absolute; top: 0; left: 70px; right: 0; border-top: 1px solid var(--divider-color); }\n.settings-row.link:hover:not(:disabled) { background: var(--hl-soft); }\n.settings-row.link:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--primary-color); }\n.settings-row.add .device-icon { color: var(--hl-brand); background: color-mix(in srgb, var(--hl-brand) 12%, transparent); }\n.settings-row.add .settings-text > span:first-child { color: var(--hl-brand); font-weight: 500; }\n.settings-text { flex: 1 1 180px; display: flex; flex-direction: column; gap: 3px; min-width: 0; font-size: 15px; }\n.settings-text > span:first-child { font-weight: 500; }\n.settings-text .muted { line-height: 1.4; }\n.settings-row select { max-width: 240px; min-height: 40px; }\n.settings-row select:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }\n.settings-chevron { color: var(--secondary-text-color); flex: none; }\n.settings-controls { display: flex; gap: 16px; flex-wrap: wrap; margin-left: auto; align-items: flex-end; }\n.adjust { display: flex; flex-direction: column; align-items: center; gap: 4px; }\n.adjust .stepper-value { min-width: 72px; text-align: center; }\n/* Heating cost at a glance: output, price, and what an hour of heating costs. */\n.settings-summary { display: flex; padding: 16px; gap: 12px; background: color-mix(in srgb, var(--hl-brand) 7%, var(--card-background-color)); }\n.settings-summary > div { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px; text-align: center; min-width: 0; }\n.settings-summary > div + div { border-left: 1px solid var(--divider-color); }\n.settings-summary b { font-size: 19px; font-weight: 600; letter-spacing: -.01em; font-variant-numeric: tabular-nums; white-space: nowrap; }\n@media (max-width: 600px) {\n  .settings { gap: 16px; }\n  .settings-row { padding: 12px 14px; gap: 12px; }\n  .settings-group > * + *::before { left: 66px; }\n  .settings-controls { width: 100%; justify-content: flex-end; }\n  .settings-row select { flex: 1 1 100%; max-width: none; margin-left: 52px; }\n  .settings-summary { padding: 14px 8px; }\n  .settings-summary b { font-size: 16px; }\n  .valve-find-label { display: none; } .valve-find { width: 36px; height: 36px; padding: 0; }\n}\n.onboarding { max-width: 560px; gap: 14px; }\n.onboarding h2 { margin: 0; text-align: center; }\n.onboarding-body { display: flex; flex-direction: column; gap: 12px; }\n.onboarding-body p { margin: 0; line-height: 1.45; }\n.onboarding-dots { display: flex; justify-content: center; gap: 6px; }\n.onboarding-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--divider-color); }\n.onboarding-dots i.past { background: color-mix(in srgb, var(--hl-brand) 45%, transparent); }\n.onboarding-dots i.on { background: var(--hl-brand); width: 20px; border-radius: 4px; }\n.onboarding-actions { display: flex; gap: 10px; justify-content: flex-end; align-items: center; }\n.onboarding-actions .sheet-go { flex: 1; }\n.room-control { display: flex; flex-direction: column; gap: 14px; }\n.room-control .room-sensor-note { margin-top: 0; justify-content: flex-start; text-align: left; }\n.room-mode-note { margin: -4px 0 0; }\n.room-schedule-page { max-width: none; display: flex; flex-direction: column; gap: 12px; }\n.room-schedule-page .room-schedule-head { justify-content: flex-end; }\n.tidy-action { min-width: 0; height: 40px; padding: 0 18px; font-size: 15px; }\n.stepper .round { touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }\ncode { font-size: 12px; padding: 1px 5px; border-radius: 5px; background: var(--hl-soft); }\n\n@media (max-width: 600px) {\n  /* Room at the bottom for the tab bar (and the phone's home indicator). */\n  main { padding: 12px 8px calc(88px + env(safe-area-inset-bottom)); gap: 12px; }\n  .card { padding: 14px; }\n  .grid { grid-template-columns: 1fr; }\n  .device-grid { grid-template-columns: 1fr; }\n    .device-big { font-size: 46px; }\n  .sheet-backdrop { align-items: flex-end; padding: 0; }\n  .fab-wrap { right: 16px; bottom: calc(84px + env(safe-area-inset-bottom)); }\n  /* Above the bottom tab bar. */\n  .sched-save { bottom: calc(84px + env(safe-area-inset-bottom)); }\n  .sched.embedded .sched-save { bottom: 0; right: auto; }\n  .sheet { max-width: none; border-radius: 24px 24px 0 0; padding-bottom: calc(18px + env(safe-area-inset-bottom)); animation: hl-rise .2s ease-out; }\n  /* Phones: the tabs become a bar along the bottom, in thumb reach. */\n  .tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 3; margin: 0; gap: 0; justify-content: space-around;\n    padding: 6px 8px calc(6px + env(safe-area-inset-bottom)); overflow: visible;\n    background: var(--card-background-color); color: var(--primary-text-color); border-top: 1px solid var(--divider-color); }\n  .tabs button { flex: 1 1 0; flex-direction: column; gap: 2px; height: 54px; padding: 0; border-radius: 14px; font-size: 11.5px; letter-spacing: 0; opacity: .7; }\n  .tabs button:hover:not(:disabled) { background: transparent; }\n  .tabs button.on, .tabs button.on:hover:not(:disabled) { background: transparent; color: var(--hl-heat); opacity: 1; }\n  .tabs .icon-wrap { --mdc-icon-size: 22px; padding: 3px 16px; border-radius: 999px; transition: background .15s; }\n  .tabs button.on .icon-wrap { background: color-mix(in srgb, var(--hl-heat) 16%, transparent); }\n}\n", dn = "/hive";
function fn(e) {
	history.pushState(null, "", `${dn}?${new URLSearchParams(e)}`), window.dispatchEvent(new CustomEvent("location-changed"));
}
var pn = "\n:host { background: none; height: 100%; }\nha-card { height: 100%; overflow: hidden; }\n.card.device { border: 0; border-radius: 0; background: none; }\n.card-note { padding: 16px; }\n";
function mn({ getHass: e, config: t }) {
	let [n, r] = (0, d.useState)(null), [i, a] = (0, d.useState)(null), [o, s] = (0, d.useState)({}), [c, l] = (0, d.useState)(null), [u, f] = (0, d.useState)(""), [m, h] = (0, d.useState)(!1), g = t.room_id;
	(0, d.useEffect)(() => {
		e().callWS({ type: "hive_local/devices" }).then((e) => {
			r(e.devices), a(e.limits), h(!e.read_only);
		}).catch((e) => f(S(e)));
		let t = [e().connection.subscribeMessage((e) => s(e.status), { type: "hive_local/subscribe" })];
		return g && t.push(e().connection.subscribeMessage((e) => l(e.rooms), { type: "hive_local/rooms/subscribe" })), () => {
			for (let e of t) e.then((e) => e()).catch(() => {});
		};
	}, [e, g]);
	let _ = (e) => /* @__PURE__ */ (0, p.jsx)("div", {
		className: "card-note muted",
		children: e
	});
	if (u) return _(u);
	if (!n || g && !c) return _("Loading…");
	if (!n.length) return _("No Hive receivers yet. Add one under Settings → Devices & services.");
	let y = n.length > 1, b = (e) => /* @__PURE__ */ (0, p.jsx)("div", {
		className: m ? void 0 : "read-only",
		style: { display: "contents" },
		children: e
	});
	if (g) {
		let t = c.find((e) => e.id === g);
		if (!t) return _("This room isn't in Hive Local any more. Pick another in the card's settings.");
		let r = o[t.receiver ?? n[0].entry_id]?.heat;
		return b(/* @__PURE__ */ (0, p.jsx)(he, {
			getHass: e,
			room: t,
			showReceiver: y,
			limits: i,
			defaultMinutes: r?.boost_minutes ?? 60,
			defaultTemp: r?.boost_temperature ?? 21,
			onOpen: () => fn({ room: t.id })
		}));
	}
	let x = t.entry_id ? n.find((e) => e.entry_id === t.entry_id) : n[0];
	if (!x) return _("This receiver isn't in Hive Local any more. Pick another in the card's settings.");
	let C = t.channel ?? x.channels[0];
	return x.channels.includes(C) ? b(/* @__PURE__ */ (0, p.jsx)(ge, {
		getHass: e,
		device: x,
		channel: C,
		info: o[x.entry_id]?.[C],
		showDevice: y,
		limits: i,
		onOpen: () => fn({
			device: x.entry_id,
			channel: C
		})
	})) : _(`${x.name} has no ${v[C].toLowerCase()}.`);
}
var hn = class extends HTMLElement {
	_hass;
	_config;
	_root;
	set hass(e) {
		let t = !this._hass;
		this._hass = e, t && this._render();
	}
	setConfig(e) {
		this._config = e, this._render();
	}
	connectedCallback() {
		if (!this._root) {
			let e = this.shadowRoot ?? this.attachShadow({ mode: "open" }), t = document.createElement("style");
			t.textContent = un + pn;
			let n = document.createElement("ha-card");
			e.append(t, n), this._root = (0, f.createRoot)(n);
		}
		this._render();
	}
	disconnectedCallback() {
		this._root?.unmount(), this._root = void 0, this.shadowRoot?.replaceChildren();
	}
	_render() {
		if (!this._root || !this._hass || !this._config) return;
		let e = this._config;
		this._root.render(/* @__PURE__ */ (0, p.jsx)(mn, {
			getHass: () => this._hass,
			config: e
		}, JSON.stringify(e)));
	}
}, gn = class extends HTMLElement {
	_hass;
	_config;
	_options = null;
	_form;
	set hass(e) {
		this._hass = e, this._form && (this._form.hass = e), this._options || this._load();
	}
	setConfig(e) {
		this._config = e, this._render();
	}
	async _load() {
		this._options = [];
		let e = this._hass;
		try {
			let { devices: t } = await e.callWS({ type: "hive_local/devices" }), n = await new Promise((t) => {
				let n = e.connection.subscribeMessage((e) => {
					t(e.rooms), n.then((e) => e()).catch(() => {});
				}, { type: "hive_local/rooms/subscribe" });
				n.catch(() => t([]));
			}), r = t.length > 1;
			this._options = [...t.flatMap((e) => e.channels.map((t) => ({
				value: `${e.entry_id}/${t}`,
				label: r ? `${e.name} · ${v[t]}` : v[t]
			}))), ...n.map((e) => ({
				value: `room/${e.id}`,
				label: e.name
			}))];
		} catch {}
		this._render();
	}
	_value() {
		let e = this._config;
		if (!e) return "";
		if (e.room_id) return `room/${e.room_id}`;
		let t = this._options?.find((e) => !e.value.startsWith("room/"))?.value.split("/")[0];
		return `${e.entry_id ?? t ?? ""}/${e.channel ?? "heat"}`;
	}
	_render() {
		this._config && this._options && (this._form || (this._form = document.createElement("ha-form"), this._form.computeLabel = () => "Show", this._form.addEventListener("value-changed", (e) => {
			e.stopPropagation();
			let [t, n] = String(e.detail.value.show ?? "").split("/"), r = t === "room" ? {
				type: this._config.type,
				room_id: n
			} : {
				type: this._config.type,
				entry_id: t,
				channel: n
			};
			this._config = r, this.dispatchEvent(new CustomEvent("config-changed", {
				detail: { config: r },
				bubbles: !0,
				composed: !0
			}));
		}), this.append(this._form)), this._form.hass = this._hass, this._form.schema = [{
			name: "show",
			required: !0,
			selector: { select: {
				mode: "dropdown",
				options: this._options
			} }
		}], this._form.data = { show: this._value() });
	}
};
customElements.get("hive-local-card-content") || customElements.define("hive-local-card-content", hn), customElements.get("hive-local-card-editor") || customElements.define("hive-local-card-editor", gn);
// src/main.tsx
var _n = class extends HTMLElement {
	_hass;
	_narrow = !1;
	_root;
	set hass(e) {
		let t = !this._hass;
		this._hass = e, t && this._render();
	}
	set narrow(e) {
		e !== this._narrow && (this._narrow = e, this._render());
	}
	connectedCallback() {
		if (!this._root) {
			let e = this.shadowRoot ?? this.attachShadow({ mode: "open" }), t = document.createElement("style");
			t.textContent = un;
			let n = document.createElement("div");
			e.append(t, n), this._root = (0, f.createRoot)(n);
		}
		this._render();
	}
	disconnectedCallback() {
		this._root?.unmount(), this._root = void 0, this.shadowRoot?.replaceChildren();
	}
	_render() {
		this._root && this._hass && this._root.render(/* @__PURE__ */ (0, p.jsx)(ln, {
			getHass: () => this._hass,
			narrow: this._narrow,
			onToggleMenu: () => this.dispatchEvent(new Event("hass-toggle-menu", {
				bubbles: !0,
				composed: !0
			}))
		}));
	}
};
customElements.get("hive-local-panel") || customElements.define("hive-local-panel", _n);
