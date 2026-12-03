// ENSv2 contract ABIs (subset) and Sepolia addresses, from ensdomains/contracts-v2 deployments/sepolia
// (the October 1, 2026 deployment the ENS CLI targets).

export const ethRegistrarAbi = [
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "commitment",
    "type": "bytes32"
   },
   {
    "internalType": "uint64",
    "name": "validFrom",
    "type": "uint64"
   },
   {
    "internalType": "uint64",
    "name": "blockTimestamp",
    "type": "uint64"
   }
  ],
  "name": "CommitmentTooNew",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "commitment",
    "type": "bytes32"
   },
   {
    "internalType": "uint64",
    "name": "validTo",
    "type": "uint64"
   },
   {
    "internalType": "uint64",
    "name": "blockTimestamp",
    "type": "uint64"
   }
  ],
  "name": "CommitmentTooOld",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint64",
    "name": "duration",
    "type": "uint64"
   },
   {
    "internalType": "uint64",
    "name": "minDuration",
    "type": "uint64"
   }
  ],
  "name": "DurationTooShort",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidOwner",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "MaxCommitmentAgeTooLow",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "NameNotAvailable",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "NameNotRenewable",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   }
  ],
  "name": "OwnableInvalidOwner",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "OwnableUnauthorizedAccount",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "token",
    "type": "address"
   }
  ],
  "name": "SafeERC20FailedOperation",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "commitment",
    "type": "bytes32"
   }
  ],
  "name": "UnexpiredCommitmentExists",
  "type": "error"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "indexed": false,
    "internalType": "string",
    "name": "label",
    "type": "string"
   },
   {
    "indexed": false,
    "internalType": "address",
    "name": "owner",
    "type": "address"
   },
   {
    "indexed": false,
    "internalType": "contract IRegistry",
    "name": "subregistry",
    "type": "address"
   },
   {
    "indexed": false,
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "indexed": false,
    "internalType": "uint64",
    "name": "duration",
    "type": "uint64"
   },
   {
    "indexed": false,
    "internalType": "contract IERC20",
    "name": "paymentToken",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "bytes32",
    "name": "referrer",
    "type": "bytes32"
   },
   {
    "indexed": false,
    "internalType": "uint256",
    "name": "base",
    "type": "uint256"
   },
   {
    "indexed": false,
    "internalType": "uint256",
    "name": "premium",
    "type": "uint256"
   }
  ],
  "name": "NameRegistered",
  "type": "event"
 },
 {
  "inputs": [],
  "name": "MIN_COMMITMENT_AGE",
  "outputs": [
   {
    "internalType": "uint64",
    "name": "",
    "type": "uint64"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "commitment",
    "type": "bytes32"
   }
  ],
  "name": "commit",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "commitment",
    "type": "bytes32"
   }
  ],
  "name": "commitmentAt",
  "outputs": [
   {
    "internalType": "uint64",
    "name": "commitTime",
    "type": "uint64"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   },
   {
    "internalType": "uint64",
    "name": "duration",
    "type": "uint64"
   },
   {
    "internalType": "contract IERC20",
    "name": "paymentToken",
    "type": "address"
   }
  ],
  "name": "getRegisterPrice",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "base",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "premium",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "isAvailable",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   },
   {
    "internalType": "bytes32",
    "name": "secret",
    "type": "bytes32"
   },
   {
    "internalType": "contract IRegistry",
    "name": "subregistry",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "internalType": "uint64",
    "name": "duration",
    "type": "uint64"
   },
   {
    "internalType": "bytes32",
    "name": "referrer",
    "type": "bytes32"
   }
  ],
  "name": "makeCommitment",
  "outputs": [
   {
    "internalType": "bytes32",
    "name": "",
    "type": "bytes32"
   }
  ],
  "stateMutability": "pure",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   },
   {
    "internalType": "bytes32",
    "name": "secret",
    "type": "bytes32"
   },
   {
    "internalType": "contract IRegistry",
    "name": "subregistry",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "internalType": "uint64",
    "name": "duration",
    "type": "uint64"
   },
   {
    "internalType": "contract IERC20",
    "name": "paymentToken",
    "type": "address"
   },
   {
    "internalType": "bytes32",
    "name": "referrer",
    "type": "bytes32"
   }
  ],
  "name": "register",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;

export const ethRegistryAbi = [
 {
  "inputs": [
   {
    "internalType": "uint64",
    "name": "oldExpiry",
    "type": "uint64"
   },
   {
    "internalType": "uint64",
    "name": "newExpiry",
    "type": "uint64"
   }
  ],
  "name": "CannotReduceExpiry",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint64",
    "name": "expiry",
    "type": "uint64"
   }
  ],
  "name": "CannotSetPastExpiry",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotGrantRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotRevokeRoles",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACInvalidAccount",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   }
  ],
  "name": "EACInvalidRoleBitmap",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMaxAssignees",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMinAssignees",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACRootResourceNotAllowed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACUnauthorizedAccountRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "balance",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "needed",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "ERC1155InsufficientBalance",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "approver",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidApprover",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "idsLength",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "valuesLength",
    "type": "uint256"
   }
  ],
  "name": "ERC1155InvalidArrayLength",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "operator",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidOperator",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "receiver",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidReceiver",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidSender",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "operator",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   }
  ],
  "name": "ERC1155MissingApprovalForAll",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "LabelAlreadyRegistered",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "LabelAlreadyReserved",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "LabelExpired",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "from",
    "type": "address"
   }
  ],
  "name": "TransferDisallowed",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "TransferUnsafeUntilRegistryIsEmancipated",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "from",
    "type": "address"
   }
  ],
  "name": "TransferUnsafeWithMultipleAssignees",
  "type": "error"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "ResolverUpdated",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "contract IRegistry",
    "name": "subregistry",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "SubregistryUpdated",
  "type": "event"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "getResolver",
  "outputs": [
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   }
  ],
  "name": "getState",
  "outputs": [
   {
    "components": [
     {
      "internalType": "enum IPermissionedRegistry.Status",
      "name": "status",
      "type": "uint8"
     },
     {
      "internalType": "uint64",
      "name": "expiry",
      "type": "uint64"
     },
     {
      "internalType": "address",
      "name": "latestOwner",
      "type": "address"
     },
     {
      "internalType": "uint256",
      "name": "tokenId",
      "type": "uint256"
     },
     {
      "internalType": "uint256",
      "name": "resource",
      "type": "uint256"
     }
    ],
    "internalType": "struct IPermissionedRegistry.State",
    "name": "state",
    "type": "tuple"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "getSubregistry",
  "outputs": [
   {
    "internalType": "contract IRegistry",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "grantRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "ownerOf",
  "outputs": [
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "roles",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   }
  ],
  "name": "setResolver",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   },
   {
    "internalType": "contract IRegistry",
    "name": "registry",
    "type": "address"
   }
  ],
  "name": "setSubregistry",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;

export const verifiableFactoryAbi = [
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "proxy",
    "type": "address"
   }
  ],
  "name": "VerificationFailed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "implementation",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "salt",
    "type": "uint256"
   },
   {
    "internalType": "bytes",
    "name": "data",
    "type": "bytes"
   }
  ],
  "name": "deployProxy",
  "outputs": [
   {
    "internalType": "address",
    "name": "proxy",
    "type": "address"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "deployer",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "salt",
    "type": "uint256"
   }
  ],
  "name": "predictProxyAddress",
  "outputs": [
   {
    "internalType": "address",
    "name": "proxy",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 }
] as const;

export const permissionedResolverAbi = [
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "target",
    "type": "address"
   }
  ],
  "name": "AddressEmptyCode",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "dns",
    "type": "bytes"
   }
  ],
  "name": "DNSDecodingFailed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotGrantRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotRevokeRoles",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACInvalidAccount",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   }
  ],
  "name": "EACInvalidRoleBitmap",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMaxAssignees",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMinAssignees",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACRootResourceNotAllowed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACUnauthorizedAccountRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "implementation",
    "type": "address"
   }
  ],
  "name": "ERC1967InvalidImplementation",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "ERC1967NonPayable",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "FailedCall",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "contentType",
    "type": "uint256"
   }
  ],
  "name": "InvalidContentType",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "addressBytes",
    "type": "bytes"
   }
  ],
  "name": "InvalidEVMAddress",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidInitialization",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidRecord",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "NotInitializing",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "UUPSUnauthorizedCallContext",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "slot",
    "type": "bytes32"
   }
  ],
  "name": "UUPSUnsupportedProxiableUUID",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes4",
    "name": "selector",
    "type": "bytes4"
   }
  ],
  "name": "UnsupportedResolverProfile",
  "type": "error"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "recordId",
    "type": "uint256"
   },
   {
    "indexed": false,
    "internalType": "uint256",
    "name": "coinType",
    "type": "uint256"
   },
   {
    "indexed": false,
    "internalType": "bytes",
    "name": "addressBytes",
    "type": "bytes"
   }
  ],
  "name": "AddressUpdated",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "recordId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "string",
    "name": "keyHash",
    "type": "string"
   },
   {
    "indexed": false,
    "internalType": "string",
    "name": "key",
    "type": "string"
   },
   {
    "indexed": false,
    "internalType": "bytes",
    "name": "value",
    "type": "bytes"
   }
  ],
  "name": "DataUpdated",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "recordId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "string",
    "name": "keyHash",
    "type": "string"
   },
   {
    "indexed": false,
    "internalType": "string",
    "name": "key",
    "type": "string"
   },
   {
    "indexed": false,
    "internalType": "string",
    "name": "value",
    "type": "string"
   }
  ],
  "name": "TextUpdated",
  "type": "event"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "grantRootRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "setter",
    "type": "bytes"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "grantSetterRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "hasRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "components": [
     {
      "internalType": "address",
      "name": "account",
      "type": "address"
     },
     {
      "internalType": "uint256",
      "name": "roleBitmap",
      "type": "uint256"
     }
    ],
    "internalType": "struct Grant[]",
    "name": "grants",
    "type": "tuple[]"
   },
   {
    "internalType": "bytes[]",
    "name": "calls",
    "type": "bytes[]"
   }
  ],
  "name": "initialize",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes[]",
    "name": "calls",
    "type": "bytes[]"
   }
  ],
  "name": "multicall",
  "outputs": [
   {
    "internalType": "bytes[]",
    "name": "results",
    "type": "bytes[]"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "revokeRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "roles",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   },
   {
    "internalType": "uint256",
    "name": "coinType",
    "type": "uint256"
   },
   {
    "internalType": "bytes",
    "name": "addressBytes",
    "type": "bytes"
   }
  ],
  "name": "setAddress",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   },
   {
    "internalType": "string",
    "name": "key",
    "type": "string"
   },
   {
    "internalType": "bytes",
    "name": "value",
    "type": "bytes"
   }
  ],
  "name": "setData",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   },
   {
    "internalType": "string",
    "name": "key",
    "type": "string"
   },
   {
    "internalType": "string",
    "name": "value",
    "type": "string"
   }
  ],
  "name": "setText",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;

export const userRegistryAbi = [
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "target",
    "type": "address"
   }
  ],
  "name": "AddressEmptyCode",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint64",
    "name": "oldExpiry",
    "type": "uint64"
   },
   {
    "internalType": "uint64",
    "name": "newExpiry",
    "type": "uint64"
   }
  ],
  "name": "CannotReduceExpiry",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint64",
    "name": "expiry",
    "type": "uint64"
   }
  ],
  "name": "CannotSetPastExpiry",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotGrantRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACCannotRevokeRoles",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACInvalidAccount",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   }
  ],
  "name": "EACInvalidRoleBitmap",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMaxAssignees",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "role",
    "type": "uint256"
   }
  ],
  "name": "EACMinAssignees",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EACRootResourceNotAllowed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "resource",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "EACUnauthorizedAccountRoles",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "balance",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "needed",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "ERC1155InsufficientBalance",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "approver",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidApprover",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "idsLength",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "valuesLength",
    "type": "uint256"
   }
  ],
  "name": "ERC1155InvalidArrayLength",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "operator",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidOperator",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "receiver",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidReceiver",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "ERC1155InvalidSender",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "operator",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   }
  ],
  "name": "ERC1155MissingApprovalForAll",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "implementation",
    "type": "address"
   }
  ],
  "name": "ERC1967InvalidImplementation",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "ERC1967NonPayable",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "FailedCall",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidInitialization",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidOwner",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "LabelAlreadyRegistered",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "LabelAlreadyReserved",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "LabelExpired",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "NotInitializing",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "from",
    "type": "address"
   }
  ],
  "name": "TransferDisallowed",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "TransferUnsafeUntilRegistryIsEmancipated",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "from",
    "type": "address"
   }
  ],
  "name": "TransferUnsafeWithMultipleAssignees",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "UUPSUnauthorizedCallContext",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "slot",
    "type": "bytes32"
   }
  ],
  "name": "UUPSUnsupportedProxiableUUID",
  "type": "error"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "ResolverUpdated",
  "type": "event"
 },
 {
  "anonymous": false,
  "inputs": [
   {
    "indexed": true,
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   },
   {
    "indexed": true,
    "internalType": "contract IRegistry",
    "name": "subregistry",
    "type": "address"
   },
   {
    "indexed": true,
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "SubregistryUpdated",
  "type": "event"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "getResolver",
  "outputs": [
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   }
  ],
  "name": "getState",
  "outputs": [
   {
    "components": [
     {
      "internalType": "enum IPermissionedRegistry.Status",
      "name": "status",
      "type": "uint8"
     },
     {
      "internalType": "uint64",
      "name": "expiry",
      "type": "uint64"
     },
     {
      "internalType": "address",
      "name": "latestOwner",
      "type": "address"
     },
     {
      "internalType": "uint256",
      "name": "tokenId",
      "type": "uint256"
     },
     {
      "internalType": "uint256",
      "name": "resource",
      "type": "uint256"
     }
    ],
    "internalType": "struct IPermissionedRegistry.State",
    "name": "state",
    "type": "tuple"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "getSubregistry",
  "outputs": [
   {
    "internalType": "contract IRegistry",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "grantRootRoles",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "components": [
     {
      "internalType": "address",
      "name": "account",
      "type": "address"
     },
     {
      "internalType": "uint256",
      "name": "roleBitmap",
      "type": "uint256"
     }
    ],
    "internalType": "struct Grant[]",
    "name": "grants",
    "type": "tuple[]"
   }
  ],
  "name": "initialize",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "tokenId",
    "type": "uint256"
   }
  ],
  "name": "ownerOf",
  "outputs": [
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   },
   {
    "internalType": "contract IRegistry",
    "name": "registry",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "roleBitmap",
    "type": "uint256"
   },
   {
    "internalType": "uint64",
    "name": "expiry",
    "type": "uint64"
   }
  ],
  "name": "register",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   },
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "roles",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "contract IRegistry",
    "name": "parent",
    "type": "address"
   },
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "setParent",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "anyId",
    "type": "uint256"
   }
  ],
  "name": "unregister",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;

export const mockUSDCAbi = [
 {
  "inputs": [],
  "name": "ECDSAInvalidSignature",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "length",
    "type": "uint256"
   }
  ],
  "name": "ECDSAInvalidSignatureLength",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes32",
    "name": "s",
    "type": "bytes32"
   }
  ],
  "name": "ECDSAInvalidSignatureS",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "spender",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "allowance",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "needed",
    "type": "uint256"
   }
  ],
  "name": "ERC20InsufficientAllowance",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "balance",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "needed",
    "type": "uint256"
   }
  ],
  "name": "ERC20InsufficientBalance",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "approver",
    "type": "address"
   }
  ],
  "name": "ERC20InvalidApprover",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "receiver",
    "type": "address"
   }
  ],
  "name": "ERC20InvalidReceiver",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   }
  ],
  "name": "ERC20InvalidSender",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "spender",
    "type": "address"
   }
  ],
  "name": "ERC20InvalidSpender",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "deadline",
    "type": "uint256"
   }
  ],
  "name": "ERC2612ExpiredSignature",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "signer",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   }
  ],
  "name": "ERC2612InvalidSigner",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "currentNonce",
    "type": "uint256"
   }
  ],
  "name": "InvalidAccountNonce",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidShortString",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "str",
    "type": "string"
   }
  ],
  "name": "StringTooLong",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "owner",
    "type": "address"
   },
   {
    "internalType": "address",
    "name": "spender",
    "type": "address"
   }
  ],
  "name": "allowance",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "spender",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "value",
    "type": "uint256"
   }
  ],
  "name": "approve",
  "outputs": [
   {
    "internalType": "bool",
    "name": "",
    "type": "bool"
   }
  ],
  "stateMutability": "nonpayable",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "account",
    "type": "address"
   }
  ],
  "name": "balanceOf",
  "outputs": [
   {
    "internalType": "uint256",
    "name": "",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [],
  "name": "decimals",
  "outputs": [
   {
    "internalType": "uint8",
    "name": "",
    "type": "uint8"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "to",
    "type": "address"
   },
   {
    "internalType": "uint256",
    "name": "amount",
    "type": "uint256"
   }
  ],
  "name": "mint",
  "outputs": [],
  "stateMutability": "nonpayable",
  "type": "function"
 }
] as const;

export const universalResolverV2Abi = [
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "dns",
    "type": "bytes"
   }
  ],
  "name": "DNSDecodingFailed",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "ens",
    "type": "string"
   }
  ],
  "name": "DNSEncodingFailed",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "EmptyAddress",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint16",
    "name": "status",
    "type": "uint16"
   },
   {
    "internalType": "string",
    "name": "message",
    "type": "string"
   }
  ],
  "name": "HttpError",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "InvalidBatchGatewayResponse",
  "type": "error"
 },
 {
  "inputs": [],
  "name": "LabelIsEmpty",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "label",
    "type": "string"
   }
  ],
  "name": "LabelIsTooLong",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "normalizedName",
    "type": "bytes"
   },
   {
    "internalType": "bytes",
    "name": "result",
    "type": "bytes"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   }
  ],
  "name": "NormalizationChangedName",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "address",
    "name": "sender",
    "type": "address"
   },
   {
    "internalType": "string[]",
    "name": "urls",
    "type": "string[]"
   },
   {
    "internalType": "bytes",
    "name": "callData",
    "type": "bytes"
   },
   {
    "internalType": "bytes4",
    "name": "callbackFunction",
    "type": "bytes4"
   },
   {
    "internalType": "bytes",
    "name": "extraData",
    "type": "bytes"
   }
  ],
  "name": "OffchainLookup",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "uint256",
    "name": "offset",
    "type": "uint256"
   },
   {
    "internalType": "uint256",
    "name": "length",
    "type": "uint256"
   }
  ],
  "name": "OffsetOutOfBoundsError",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "primary",
    "type": "string"
   }
  ],
  "name": "PrimaryNameNotNormalized",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "errorData",
    "type": "bytes"
   }
  ],
  "name": "ResolverError",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   },
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   }
  ],
  "name": "ResolverNotContract",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   }
  ],
  "name": "ResolverNotFound",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "string",
    "name": "primary",
    "type": "string"
   },
   {
    "internalType": "bytes",
    "name": "primaryAddress",
    "type": "bytes"
   }
  ],
  "name": "ReverseAddressMismatch",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "",
    "type": "bytes"
   }
  ],
  "name": "UnsafeBatchGatewayResponse",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes4",
    "name": "selector",
    "type": "bytes4"
   }
  ],
  "name": "UnsupportedResolverProfile",
  "type": "error"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   }
  ],
  "name": "findResolver",
  "outputs": [
   {
    "internalType": "address",
    "name": "resolver",
    "type": "address"
   },
   {
    "internalType": "bytes32",
    "name": "node",
    "type": "bytes32"
   },
   {
    "internalType": "uint256",
    "name": "offset",
    "type": "uint256"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 },
 {
  "inputs": [
   {
    "internalType": "bytes",
    "name": "name",
    "type": "bytes"
   },
   {
    "internalType": "bytes",
    "name": "data",
    "type": "bytes"
   }
  ],
  "name": "resolve",
  "outputs": [
   {
    "internalType": "bytes",
    "name": "",
    "type": "bytes"
   },
   {
    "internalType": "address",
    "name": "",
    "type": "address"
   }
  ],
  "stateMutability": "view",
  "type": "function"
 }
] as const;

export const ENSV2_SEPOLIA = {
 "ETHRegistrar": "0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3",
 "ETHRegistry": "0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4",
 "VerifiableFactory": "0xda70306c98e97ece36f997a21368e53298572991",
 "MockUSDC": "0x240b0316df57887dbbe58b586508b19e633a14aa",
 "UniversalResolverV2": "0x24e1d8e068620b647ca097f961a61055f4f42d72",
 "PermissionedResolverImpl": "0x115eb53f0c60696633855f90b138178fb40b2b2c",
 "UserRegistryImpl": "0x9bd8a88719068d09ecee662f36c0e3856708366a"
} as const;
