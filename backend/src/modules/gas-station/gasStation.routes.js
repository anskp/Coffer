/**
 * @file routes/fireblocks/gasStation.js
 * @description Fireblocks v2 compatible Gas Station endpoints.
 */

import express from 'express';

export const gasStationRouter = express.Router();

let gasConfig = {
  balance: {
    ETH: '1.450',
    MATIC: '250.00',
    BNB: '4.20',
  },
  configuration: {
    gasThreshold: '0.05',
    gasCap: '0.25',
    maxFeePerGas: '45',
    maxPriorityFeePerGas: '2.5',
    autoRefuel: true,
  },
};

/**
 * GET /v1/gas_station
 */
gasStationRouter.get(['/gas_station', '/v1/gas_station'], (req, res) => {
  res.json({
    balance: gasConfig.balance,
    configuration: gasConfig.configuration,
  });
});

/**
 * GET /v1/gas_station/configuration
 */
gasStationRouter.get(['/gas_station/configuration', '/v1/gas_station/configuration'], (req, res) => {
  res.json(gasConfig.configuration);
});

/**
 * PUT /v1/gas_station/configuration
 */
gasStationRouter.put(['/gas_station/configuration', '/v1/gas_station/configuration'], (req, res) => {
  gasConfig.configuration = { ...gasConfig.configuration, ...req.body };
  res.json(gasConfig.configuration);
});

