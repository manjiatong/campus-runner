// 全站统一线性图标：24×24 基准、1.8 线宽、圆端点/圆连接、颜色跟随 currentColor。
// 只做 stroke 图形，不用 emoji、不用位图、不带硬编码颜色。
// 颜色由使用处的 className 决定：未激活用 var(--muted)，#9AA3B2；激活用 var(--primary) #4F7CFF。

const BASE_PROPS = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export default function Icon({ children, className = '', size = 24, ...rest }) {
  return (
    <svg {...BASE_PROPS} width={size} height={size} className={`ic ${className}`.trim()} {...rest}>
      {children}
    </svg>
  );
}

// 大厅：房子
export const HomeIcon = (p) => (
  <Icon {...p}>
    <path d="M4 11.5 12 4l8 7.5" />
    <path d="M6 10v9h12v-9" />
  </Icon>
);

// 发单：加号
export const PlusIcon = (p) => (
  <Icon {...p}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Icon>
);

// 消息：铃铛
export const BellIcon = (p) => (
  <Icon {...p}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2Z" />
  </Icon>
);

// 我的：人像
export const UserIcon = (p) => (
  <Icon {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
  </Icon>
);

// 登录页 logo：小货车（车厢 + 车头 + 两个轮子）
export const TruckIcon = (p) => (
  <Icon {...p}>
    <path d="M4 7h11v9H4z" />
    <path d="M15 10h3l2 2.5V16h-5z" />
    <circle cx="7.5" cy="18" r="2" />
    <circle cx="17.5" cy="18" r="2" />
  </Icon>
);
