// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

contract MandateGuard {
    error InvalidMandate();
    error UnauthorizedAgent();
    error MandateExpired();
    error SellerNotAllowed();
    error AmountOutsideMandate();
    error InvalidOrder();
    error AlreadyApproved();

    event OrderApproved(bytes32 indexed orderId, address indexed seller, uint256 usdcMicros);

    address public immutable agent;
    address public immutable seller;
    uint256 public immutable maxUsdcMicros;
    uint256 public immutable expiresAt;
    mapping(bytes32 orderId => bool) public approved;

    constructor(address agent_, address seller_, uint256 maxUsdcMicros_, uint256 expiresAt_) {
        if (agent_ == address(0) || seller_ == address(0) || maxUsdcMicros_ == 0 || expiresAt_ <= block.timestamp) {
            revert InvalidMandate();
        }
        agent = agent_;
        seller = seller_;
        maxUsdcMicros = maxUsdcMicros_;
        expiresAt = expiresAt_;
    }

    function approveOrder(bytes32 orderId, address recipient, uint256 usdcMicros) external {
        if (msg.sender != agent) revert UnauthorizedAgent();
        if (block.timestamp >= expiresAt) revert MandateExpired();
        if (recipient != seller) revert SellerNotAllowed();
        if (usdcMicros == 0 || usdcMicros > maxUsdcMicros) revert AmountOutsideMandate();
        if (orderId == bytes32(0)) revert InvalidOrder();
        if (approved[orderId]) revert AlreadyApproved();

        approved[orderId] = true;
        emit OrderApproved(orderId, recipient, usdcMicros);
    }
}
