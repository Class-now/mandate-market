// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {MandateGuard} from "../src/MandateGuard.sol";

interface Vm {
    function expectRevert(bytes4 selector) external;
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
}

contract MandateGuardTest {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant AGENT = address(0xA11CE);
    address private constant SELLER = address(0x5E11E2);
    bytes32 private constant ORDER = keccak256("tea order 1");
    uint256 private constant CAP = 50_000_000;

    MandateGuard private guard;
    uint256 private expiresAt;

    function setUp() public {
        expiresAt = block.timestamp + 1 days;
        guard = new MandateGuard(AGENT, SELLER, CAP, expiresAt);
    }

    function testApprovesAtLimitAndRejectsReplay() public {
        vm.prank(AGENT);
        guard.approveOrder(ORDER, SELLER, CAP);
        require(guard.approved(ORDER));

        vm.expectRevert(MandateGuard.AlreadyApproved.selector);
        vm.prank(AGENT);
        guard.approveOrder(ORDER, SELLER, CAP);
    }

    function testRejectsUnknownAgent() public {
        vm.expectRevert(MandateGuard.UnauthorizedAgent.selector);
        guard.approveOrder(ORDER, SELLER, CAP);
    }

    function testRejectsUnknownSeller() public {
        vm.expectRevert(MandateGuard.SellerNotAllowed.selector);
        vm.prank(AGENT);
        guard.approveOrder(ORDER, address(1), CAP);
    }

    function testRejectsAboveLimit() public {
        vm.expectRevert(MandateGuard.AmountOutsideMandate.selector);
        vm.prank(AGENT);
        guard.approveOrder(ORDER, SELLER, CAP + 1);
        require(!guard.approved(ORDER));
    }

    function testRejectsAtExpiry() public {
        vm.warp(expiresAt);
        vm.expectRevert(MandateGuard.MandateExpired.selector);
        vm.prank(AGENT);
        guard.approveOrder(ORDER, SELLER, CAP);
    }
}
