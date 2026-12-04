// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @notice Cotas fictícias para testes. O emissor deve validar o pagamento fora da rede.
contract CotaGoToken is ERC20, AccessControl {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    mapping(bytes32 paymentId => bool processed) public processedPayments;

    error InvalidAddress();
    error InvalidPaymentId();
    error InvalidQuantity();
    error PaymentAlreadyProcessed(bytes32 paymentId);

    event SharesIssued(bytes32 indexed paymentId, address indexed investor, uint256 quantity);

    constructor(address admin, address minter) ERC20("CotaGo Cota Ficticia", "COTAGO") {
        if (admin == address(0) || minter == address(0)) revert InvalidAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, minter);
    }

    /// @notice A menor unidade representa uma cota inteira.
    function decimals() public pure override returns (uint8) {
        return 0;
    }

    /// @dev paymentId é um identificador opaco e único por pagamento, sem dados pessoais.
    function issue(bytes32 paymentId, address investor, uint256 quantity) external onlyRole(MINTER_ROLE) {
        if (paymentId == bytes32(0)) revert InvalidPaymentId();
        if (investor == address(0)) revert InvalidAddress();
        if (quantity == 0) revert InvalidQuantity();
        if (processedPayments[paymentId]) revert PaymentAlreadyProcessed(paymentId);

        processedPayments[paymentId] = true;
        _mint(investor, quantity);
        emit SharesIssued(paymentId, investor, quantity);
    }
}
